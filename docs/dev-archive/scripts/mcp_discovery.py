#!/usr/bin/env python3
from __future__ import annotations

import argparse
import base64
import getpass
import json
import os
import queue
import signal
import socket
import subprocess
import sys
import textwrap
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from collections.abc import Iterator
from typing import Any, BinaryIO
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen

JSON = dict[str, Any]
SECRET_PLACEHOLDERS = {
    "__MCP_SECRET__",
    "${MCP_SECRET}",
    "$MCP_SECRET",
    "<token>",
    "<key>",
    "<token-or-key>",
    "<auth>",
    "<secret>",
}
DEFAULT_PROTOCOL_VERSION = "2025-11-05"
CLIENT_INFO = {"name": "mcp-discover", "version": "2.2.0"}
DEFAULT_HTTP_ACCEPT = "application/json, text/event-stream"
SSE_COMPAT_ACCEPT = "application/json, text/event-stream"
DEFAULT_TRACE_BODY_LIMIT = 1200
DEFAULT_MAX_TOTAL_TIMEOUT = 60.0


class MCPError(RuntimeError):
    """Raised for MCP-specific failures."""


@dataclass
class DiscoveryResult:
    server_info: JSON
    capabilities: JSON
    protocol_version: str | None
    tools: list[JSON]
    resources: list[JSON]
    resource_templates: list[JSON]
    prompts: list[JSON]

    def to_json(self) -> JSON:
        return {
            "protocolVersion": self.protocol_version,
            "serverInfo": self.server_info,
            "capabilities": self.capabilities,
            "tools": self.tools,
            "resources": self.resources,
            "resourceTemplates": self.resource_templates,
            "prompts": self.prompts,
        }


class TraceLogger:
    def __init__(self, enabled: bool = False, stream: Any | None = None, body_limit: int = DEFAULT_TRACE_BODY_LIMIT) -> None:
        self.enabled = enabled
        self.stream = stream if stream is not None else sys.stderr
        self.body_limit = max(80, body_limit)
        self._lock = threading.Lock()

    def log(self, message: str) -> None:
        if not self.enabled:
            return
        with self._lock:
            print(f"[trace] {message}", file=self.stream)

    def payload(self, direction: str, payload: Any) -> None:
        if not self.enabled:
            return
        try:
            text = json.dumps(payload, ensure_ascii=False, sort_keys=True)
        except TypeError:
            text = repr(payload)
        if len(text) > self.body_limit:
            text = text[: self.body_limit - 3] + "..."
        self.log(f"{direction} {text}")


class JsonRpcClient:
    def __init__(
        self,
        timeout: float,
        max_total_timeout: float | None = None,
        reset_timeout_on_progress: bool = True,
        trace: TraceLogger | None = None,
    ) -> None:
        self.timeout = timeout
        self.max_total_timeout = max_total_timeout if max_total_timeout is not None else max(timeout, DEFAULT_MAX_TOTAL_TIMEOUT)
        self.reset_timeout_on_progress = reset_timeout_on_progress
        self.trace = trace or TraceLogger(enabled=False)
        self._next_id = 1

    def request(self, method: str, params: JSON | None = None) -> JSON:
        raise NotImplementedError

    def notify(self, method: str, params: JSON | None = None) -> None:
        raise NotImplementedError

    def close(self) -> None:
        return None

    def _make_id(self) -> int:
        request_id = self._next_id
        self._next_id += 1
        return request_id


class StdioMCPClient(JsonRpcClient):
    def __init__(
        self,
        command: list[str],
        env: dict[str, str] | None = None,
        cwd: str | None = None,
        timeout: float = 30.0,
        max_total_timeout: float | None = None,
        reset_timeout_on_progress: bool = True,
        trace: TraceLogger | None = None,
    ) -> None:
        super().__init__(
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )
        if not command:
            raise MCPError("stdio command is empty")

        merged_env = os.environ.copy()
        if env:
            merged_env.update(env)

        popen_kwargs: dict[str, Any] = {
            "args": command,
            "stdin": subprocess.PIPE,
            "stdout": subprocess.PIPE,
            "stderr": None,
            "env": merged_env,
            "cwd": cwd,
            "bufsize": 0,
        }
        if os.name == "nt":
            popen_kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0) | getattr(
                subprocess, "CREATE_NEW_PROCESS_GROUP", 0
            )
        else:
            popen_kwargs["start_new_session"] = True

        try:
            self.proc = subprocess.Popen(**popen_kwargs)
        except FileNotFoundError as exc:
            raise MCPError(
                f"could not start the stdio MCP server because the program {command[0]!r} was not found. "
                "Install it, or fix the configured command."
            ) from exc
        except PermissionError as exc:
            raise MCPError(
                f"could not start the stdio MCP server because {command[0]!r} is not executable. "
                "Check file permissions or the command path."
            ) from exc
        except OSError as exc:
            raise MCPError(f"could not start the stdio MCP server: {exc}") from exc

        if self.proc.stdin is None or self.proc.stdout is None:
            self.close()
            raise MCPError("failed to create stdio pipes")

        self.trace.log(f"spawned stdio server pid={self.proc.pid} command={command!r} cwd={cwd!r}")
        self._messages: queue.Queue[JSON | BaseException] = queue.Queue()
        self._reader_thread = threading.Thread(target=self._reader_loop, name="mcp-stdio-reader", daemon=True)
        self._reader_thread.start()

    def close(self) -> None:
        proc = getattr(self, "proc", None)
        if proc is None:
            return
        try:
            stdin = getattr(proc, "stdin", None)
            if stdin is not None:
                try:
                    stdin.close()
                except OSError:
                    pass

            if proc.poll() is None:
                self._terminate_process_tree(proc)
        finally:
            reader_thread = getattr(self, "_reader_thread", None)
            if reader_thread is not None:
                reader_thread.join(timeout=1)

    def _terminate_process_tree(self, proc: subprocess.Popen[Any]) -> None:
        self.trace.log(f"terminating stdio server pid={proc.pid}")
        try:
            if os.name == "nt":
                try:
                    proc.send_signal(signal.CTRL_BREAK_EVENT)  # type: ignore[arg-type]
                except (OSError, ValueError, AttributeError):
                    pass
                try:
                    proc.terminate()
                except OSError:
                    pass
            else:
                try:
                    os.killpg(proc.pid, signal.SIGTERM)
                except OSError:
                    try:
                        proc.terminate()
                    except OSError:
                        pass
            proc.wait(timeout=2)
            return
        except subprocess.TimeoutExpired:
            self.trace.log(f"stdio server pid={proc.pid} did not exit after terminate; killing")
        except OSError:
            pass

        try:
            if os.name == "nt":
                proc.kill()
            else:
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except OSError:
                    proc.kill()
        except OSError:
            pass
        try:
            proc.wait(timeout=2)
        except subprocess.TimeoutExpired:
            pass

    def _reader_loop(self) -> None:
        try:
            while True:
                message = self._read_message()
                if message is None:
                    return
                self.trace.payload("stdio <-", message)
                self._messages.put(message)
        except BaseException as exc:
            self._messages.put(exc)

    def _read_message(self) -> JSON | None:
        stdout: BinaryIO = self.proc.stdout  # type: ignore[assignment]
        assert stdout is not None
        while True:
            line: bytes = stdout.readline()
            if not line:
                exit_code = self.proc.poll()
                if exit_code is None:
                    raise MCPError("stdio stream closed by server")
                raise MCPError(
                    "the stdio MCP server exited before completing the current request. "
                    f"Exit code: {exit_code}. Check that the command starts an MCP server and that any required "
                    "configuration or credentials were provided."
                )
            stripped = line.strip()
            if not stripped:
                continue
            try:
                text = stripped.decode("utf-8")
            except UnicodeDecodeError as exc:
                preview = stripped.decode("utf-8", errors="replace")
                raise MCPError(
                    "the stdio server sent non-UTF-8 data on stdout. "
                    f"Received: {preview!r}. Make sure the command launches an MCP server."
                ) from exc
            try:
                message = json.loads(text)
            except json.JSONDecodeError:
                # Not JSON — might be a log line or Content-Length header from
                # an older server using LSP-style framing. Skip it.
                continue
            if not isinstance(message, dict):
                continue
            return message

    def _send(self, payload: JSON) -> None:
        stdin: BinaryIO = self.proc.stdin  # type: ignore[assignment]
        assert stdin is not None
        frame = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8") + b"\n"
        try:
            self.trace.payload("stdio ->", payload)
            stdin.write(frame)
            stdin.flush()
        except BrokenPipeError as exc:
            exit_code = self.proc.poll()
            if exit_code is None:
                raise MCPError("failed to write to the stdio MCP server because the pipe was closed") from exc
            raise MCPError(f"failed to write to the stdio MCP server because it already exited with code {exit_code}") from exc
        except OSError as exc:
            raise MCPError(f"failed to write to the stdio MCP server: {exc}") from exc

    def _wait_for_message(self, request_id: int) -> JSON:
        step_deadline = time.monotonic() + self.timeout
        total_deadline = time.monotonic() + max(self.timeout, self.max_total_timeout)
        while True:
            now = time.monotonic()
            if now >= step_deadline:
                raise MCPError(f"timed out waiting for response to request id={request_id}")
            if now >= total_deadline:
                raise MCPError(f"timed out waiting for response to request id={request_id} (max total timeout reached)")
            timeout = max(0.0, min(step_deadline - now, total_deadline - now))
            try:
                item = self._messages.get(timeout=timeout)
            except queue.Empty as exc:
                raise MCPError(f"timed out waiting for response to request id={request_id}") from exc
            if isinstance(item, BaseException):
                if isinstance(item, MCPError):
                    raise item
                raise MCPError(str(item)) from item
            if item.get("id") == request_id:
                return item
            if self._is_progress_notification(item):
                self.trace.payload("stdio progress", item)
                if self.reset_timeout_on_progress:
                    step_deadline = time.monotonic() + self.timeout
                continue
            self.trace.payload("stdio ignored", item)

    @staticmethod
    def _is_progress_notification(item: JSON) -> bool:
        return item.get("method") == "notifications/progress" and "id" not in item

    def request(self, method: str, params: JSON | None = None) -> JSON:
        request_id = self._make_id()
        self._send({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}})
        message = self._wait_for_message(request_id)
        return _extract_jsonrpc_result(message, method)

    def notify(self, method: str, params: JSON | None = None) -> None:
        self._send({"jsonrpc": "2.0", "method": method, "params": params or {}})


class StreamableHttpMCPClient(JsonRpcClient):
    def __init__(
        self,
        endpoint: str,
        headers: dict[str, str] | None = None,
        timeout: float = 30.0,
        max_total_timeout: float | None = None,
        reset_timeout_on_progress: bool = True,
        trace: TraceLogger | None = None,
    ) -> None:
        super().__init__(
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )
        self.endpoint = endpoint
        self.headers = {
            "Accept": DEFAULT_HTTP_ACCEPT,
            "Content-Type": "application/json",
            "User-Agent": f"{CLIENT_INFO['name']}/{CLIENT_INFO['version']}",
            "Cache-Control": "no-cache",
        }
        if headers:
            self.headers.update(headers)

    def request(self, method: str, params: JSON | None = None) -> JSON:
        request_id = self._make_id()
        payload = {"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}}
        request = _build_request(
            self.endpoint,
            method="POST",
            headers=self.headers,
            data=_encode_json(payload),
        )
        try:
            self.trace.payload("http ->", payload)
            with urlopen(request, timeout=self.timeout) as response:
                content_type = (response.headers.get("Content-Type", "") or "").lower()
                self.trace.log(f"http <- {getattr(response, 'status', '<unknown>')} {content_type!r} from {self.endpoint!r}")
                if "text/event-stream" in content_type:
                    return self._read_sse_response(response, method, request_id)
                return self._read_json_response(response, method, request_id)
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise _explain_http_error(exc.code, body, self.endpoint) from exc
        except URLError as exc:
            raise MCPError(
                f"HTTP connection failed for {self.endpoint!r}: {exc}. Check the URL, network reachability, and TLS settings."
            ) from exc
        except (socket.timeout, TimeoutError) as exc:
            raise MCPError(f"timed out waiting for HTTP response from {self.endpoint!r}") from exc
        except OSError as exc:
            raise MCPError(f"HTTP request failed for {self.endpoint!r}: {exc}") from exc

    def notify(self, method: str, params: JSON | None = None) -> None:
        payload = {"jsonrpc": "2.0", "method": method, "params": params or {}}
        request = _build_request(
            self.endpoint,
            method="POST",
            headers=self.headers,
            data=_encode_json(payload),
        )
        try:
            self.trace.payload("http ->", payload)
            with urlopen(request, timeout=self.timeout) as response:
                body = response.read()
                content_type = (response.headers.get("Content-Type", "") or "").lower()
                self.trace.log(f"http <- notify {getattr(response, 'status', '<unknown>')} {content_type!r} from {self.endpoint!r}")
                if not body:
                    return
                if "text/event-stream" in content_type:
                    for message in _iter_sse_json_messages_from_response(response, initial_bytes=body):
                        self.trace.payload("http <-", message)
                        if isinstance(message, dict) and "error" in message:
                            raise MCPError(f"{method} failed: {message['error']}")
                    return
                if "application/json" in content_type or body[:1] in {b"{", b"["}:
                    try:
                        parsed = json.loads(body.decode("utf-8"))
                    except (UnicodeDecodeError, json.JSONDecodeError):
                        return
                    self.trace.payload("http <-", parsed)
                    if isinstance(parsed, dict) and "error" in parsed:
                        raise MCPError(f"{method} failed: {parsed['error']}")
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise _explain_http_error(exc.code, body, self.endpoint) from exc
        except URLError as exc:
            raise MCPError(
                f"HTTP connection failed for {self.endpoint!r}: {exc}. Check the URL, network reachability, and TLS settings."
            ) from exc
        except (socket.timeout, TimeoutError) as exc:
            raise MCPError(f"timed out waiting for HTTP response from {self.endpoint!r}") from exc
        except OSError as exc:
            raise MCPError(f"HTTP request failed for {self.endpoint!r}: {exc}") from exc

    def _read_json_response(self, response: Any, method: str, request_id: int) -> JSON:
        raw = response.read()
        if not raw:
            raise MCPError(f"{method} returned an empty HTTP response body")
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except UnicodeDecodeError as exc:
            raise MCPError(f"{method} returned a non-UTF-8 HTTP response body") from exc
        except json.JSONDecodeError as exc:
            preview = raw.decode("utf-8", errors="replace")
            if len(preview) > 240:
                preview = preview[:237] + "..."
            raise MCPError(f"{method} returned invalid JSON: {preview!r}") from exc

        self.trace.payload("http <-", parsed)
        if isinstance(parsed, list):
            for item in parsed:
                if isinstance(item, dict) and item.get("id") == request_id:
                    return _extract_jsonrpc_result(item, method)
            raise MCPError(f"{method} returned a batch response without a matching id={request_id}")
        if not isinstance(parsed, dict):
            raise MCPError(f"{method} returned a non-object JSON response")
        return _extract_jsonrpc_result(parsed, method)

    def _read_sse_response(self, response: Any, method: str, request_id: int) -> JSON:
        step_deadline = time.monotonic() + self.timeout
        total_deadline = time.monotonic() + max(self.timeout, self.max_total_timeout)
        for message in _iter_sse_json_messages_from_response(response):
            self.trace.payload("http <-", message)
            if message.get("id") == request_id:
                return _extract_jsonrpc_result(message, method)
            if self._is_progress_notification(message):
                if self.reset_timeout_on_progress:
                    step_deadline = time.monotonic() + self.timeout
            now = time.monotonic()
            if now >= step_deadline:
                raise MCPError(f"timed out waiting for HTTP SSE response to request id={request_id}")
            if now >= total_deadline:
                raise MCPError(f"timed out waiting for HTTP SSE response to request id={request_id} (max total timeout reached)")
        raise MCPError(f"{method} did not return a matching response id={request_id} on the SSE stream")

    @staticmethod
    def _is_progress_notification(item: JSON) -> bool:
        return item.get("method") == "notifications/progress" and "id" not in item


class LegacySSESession:
    def __init__(
        self,
        sse_url: str,
        post_url: str,
        headers: dict[str, str],
        timeout: float,
        max_total_timeout: float | None,
        reset_timeout_on_progress: bool,
        trace: TraceLogger | None = None,
    ) -> None:
        self.sse_url = sse_url
        self.post_url = post_url
        self.headers = dict(headers)
        self.timeout = timeout
        self.max_total_timeout = max_total_timeout if max_total_timeout is not None else max(timeout, DEFAULT_MAX_TOTAL_TIMEOUT)
        self.reset_timeout_on_progress = reset_timeout_on_progress
        self.trace = trace or TraceLogger(enabled=False)
        self._messages: queue.Queue[JSON | BaseException] = queue.Queue()
        self._stop_event = threading.Event()
        self._response: Any | None = None
        self._reader_thread = threading.Thread(target=self._reader_loop, name="mcp-legacy-sse-reader", daemon=True)
        self._connect()

    def _connect(self) -> None:
        request = _build_request(
            self.sse_url,
            method="GET",
            headers={**self.headers, "Accept": "text/event-stream", "Cache-Control": "no-cache"},
            data=None,
        )
        try:
            response = urlopen(request, timeout=self.timeout)
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise _explain_http_error(exc.code, body, self.sse_url) from exc
        except URLError as exc:
            raise MCPError(f"failed to open legacy SSE stream {self.sse_url!r}: {exc}") from exc
        except (socket.timeout, TimeoutError) as exc:
            raise MCPError(f"timed out opening legacy SSE stream {self.sse_url!r}") from exc
        except OSError as exc:
            raise MCPError(f"failed to open legacy SSE stream {self.sse_url!r}: {exc}") from exc

        content_type = (response.headers.get("Content-Type", "") or "").lower()
        if "text/event-stream" not in content_type:
            try:
                preview = response.read(240).decode("utf-8", errors="replace")
            finally:
                response.close()
            raise MCPError(
                f"legacy SSE endpoint {self.sse_url!r} did not return text/event-stream; got {content_type!r}. "
                f"Response preview: {preview!r}"
            )

        self._response = response
        self.trace.log(f"connected legacy SSE stream {self.sse_url!r}")
        self._reader_thread.start()
        endpoint = self._wait_for_endpoint()
        self.post_url = urljoin(self.sse_url, endpoint)
        self.trace.log(f"legacy SSE endpoint event resolved POST URL to {self.post_url!r}")

    def _wait_for_endpoint(self) -> str:
        deadline = time.monotonic() + self.timeout
        pending_items: list[JSON] = []
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                for pending in pending_items:
                    self._messages.put(pending)
                raise MCPError(
                    "timed out waiting for the legacy SSE 'endpoint' event. The server may not support legacy SSE."
                )
            try:
                item = self._messages.get(timeout=remaining)
            except queue.Empty as exc:
                for pending in pending_items:
                    self._messages.put(pending)
                raise MCPError(
                    "timed out waiting for the legacy SSE 'endpoint' event. The server may not support legacy SSE."
                ) from exc
            if isinstance(item, BaseException):
                for pending in pending_items:
                    self._messages.put(pending)
                if isinstance(item, MCPError):
                    raise item
                raise MCPError(str(item)) from item
            endpoint = item.get("__legacy_endpoint__")
            if isinstance(endpoint, str) and endpoint.strip():
                for pending in pending_items:
                    self._messages.put(pending)
                return endpoint.strip()
            self.trace.payload("sse queued", item)
            pending_items.append(item)

    def _reader_loop(self) -> None:
        response = self._response
        if response is None:
            return
        try:
            for event_name, data in _iter_sse_events_from_response(response):
                if self._stop_event.is_set():
                    return
                if event_name == "endpoint":
                    self._messages.put({"__legacy_endpoint__": data})
                    continue
                try:
                    parsed = json.loads(data)
                except json.JSONDecodeError:
                    self.trace.log(f"ignoring non-JSON SSE event {event_name!r}: {data[:160]!r}")
                    continue
                if isinstance(parsed, dict):
                    self.trace.payload("sse <-", parsed)
                    self._messages.put(parsed)
        except BaseException as exc:
            self._messages.put(exc)
        finally:
            try:
                response.close()
            except OSError:
                pass

    def close(self) -> None:
        self._stop_event.set()
        response = self._response
        if response is not None:
            try:
                response.close()
            except OSError:
                pass
        self._reader_thread.join(timeout=1)

    def request(self, payload: JSON) -> JSON:
        request_id = payload.get("id")
        request = _build_request(
            self.post_url,
            method="POST",
            headers={
                **self.headers,
                "Accept": "application/json, text/event-stream",
                "Content-Type": "application/json",
                "Cache-Control": "no-cache",
            },
            data=_encode_json(payload),
        )
        self.trace.payload("sse ->", payload)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                body = response.read()
                if body:
                    content_type = (response.headers.get("Content-Type", "") or "").lower()
                    if "application/json" in content_type or body[:1] in {b"{", b"["}:
                        try:
                            parsed = json.loads(body.decode("utf-8"))
                        except (UnicodeDecodeError, json.JSONDecodeError):
                            parsed = None
                        if isinstance(parsed, dict):
                            self.trace.payload("sse <-", parsed)
                            if parsed.get("id") == request_id:
                                return parsed
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise _explain_http_error(exc.code, body, self.post_url) from exc
        except URLError as exc:
            raise MCPError(f"legacy SSE POST failed for {self.post_url!r}: {exc}") from exc
        except (socket.timeout, TimeoutError) as exc:
            raise MCPError(f"timed out waiting for legacy SSE response from {self.post_url!r}") from exc
        except OSError as exc:
            raise MCPError(f"legacy SSE POST failed for {self.post_url!r}: {exc}") from exc

        step_deadline = time.monotonic() + self.timeout
        total_deadline = time.monotonic() + max(self.timeout, self.max_total_timeout)
        while True:
            now = time.monotonic()
            if now >= step_deadline:
                raise MCPError(f"timed out waiting for legacy SSE response to request id={request_id}")
            if now >= total_deadline:
                raise MCPError(
                    f"timed out waiting for legacy SSE response to request id={request_id} (max total timeout reached)"
                )
            timeout = max(0.0, min(step_deadline - now, total_deadline - now))
            try:
                item = self._messages.get(timeout=timeout)
            except queue.Empty as exc:
                raise MCPError(f"timed out waiting for legacy SSE response to request id={request_id}") from exc
            if isinstance(item, BaseException):
                if isinstance(item, MCPError):
                    raise item
                raise MCPError(str(item)) from item
            if item.get("id") == request_id:
                return item
            if self._is_progress_notification(item):
                self.trace.payload("sse progress", item)
                if self.reset_timeout_on_progress:
                    step_deadline = time.monotonic() + self.timeout
                continue
            self.trace.payload("sse ignored", item)

    def notify(self, payload: JSON) -> None:
        request = _build_request(
            self.post_url,
            method="POST",
            headers={
                **self.headers,
                "Accept": "application/json, text/event-stream",
                "Content-Type": "application/json",
                "Cache-Control": "no-cache",
            },
            data=_encode_json(payload),
        )
        self.trace.payload("sse ->", payload)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                body = response.read()
                if not body:
                    return
                content_type = (response.headers.get("Content-Type", "") or "").lower()
                if "application/json" in content_type or body[:1] in {b"{", b"["}:
                    try:
                        parsed = json.loads(body.decode("utf-8"))
                    except (UnicodeDecodeError, json.JSONDecodeError):
                        return
                    self.trace.payload("sse <-", parsed)
                    if isinstance(parsed, dict) and "error" in parsed:
                        raise MCPError(f"{payload.get('method', '<notification>')} failed: {parsed['error']}")
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise _explain_http_error(exc.code, body, self.post_url) from exc
        except URLError as exc:
            raise MCPError(f"legacy SSE notification failed for {self.post_url!r}: {exc}") from exc
        except (socket.timeout, TimeoutError) as exc:
            raise MCPError(f"timed out waiting for legacy SSE response from {self.post_url!r}") from exc
        except OSError as exc:
            raise MCPError(f"legacy SSE notification failed for {self.post_url!r}: {exc}") from exc

    @staticmethod
    def _is_progress_notification(item: JSON) -> bool:
        return item.get("method") == "notifications/progress" and "id" not in item


class LegacySSEMCPClient(JsonRpcClient):
    def __init__(
        self,
        sse_url: str,
        headers: dict[str, str] | None = None,
        timeout: float = 30.0,
        max_total_timeout: float | None = None,
        reset_timeout_on_progress: bool = True,
        trace: TraceLogger | None = None,
    ) -> None:
        super().__init__(
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )
        self.sse_url = sse_url
        header_map = {
            "User-Agent": f"{CLIENT_INFO['name']}/{CLIENT_INFO['version']}",
        }
        if headers:
            header_map.update(headers)
        self._session = LegacySSESession(
            sse_url=sse_url,
            post_url=sse_url,
            headers=header_map,
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )

    def close(self) -> None:
        self._session.close()

    def request(self, method: str, params: JSON | None = None) -> JSON:
        request_id = self._make_id()
        message = self._session.request({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}})
        return _extract_jsonrpc_result(message, method)

    def notify(self, method: str, params: JSON | None = None) -> None:
        self._session.notify({"jsonrpc": "2.0", "method": method, "params": params or {}})


def _encode_json(payload: Any) -> bytes:
    return json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def _build_request(url: str, *, method: str, headers: dict[str, str], data: bytes | None) -> Request:
    return Request(url, data=data, headers=headers, method=method)


def _extract_jsonrpc_result(message: JSON, method: str) -> JSON:
    if "error" in message:
        error_obj = message["error"]
        if isinstance(error_obj, dict):
            code = error_obj.get("code")
            msg = error_obj.get("message")
            if msg is not None and code is not None:
                raise MCPError(f"{method} failed (code {code}): {msg}")
            if msg is not None:
                raise MCPError(f"{method} failed: {msg}")
            raise MCPError(f"{method} failed: {json.dumps(error_obj, ensure_ascii=False)}")
        raise MCPError(f"{method} failed: {error_obj}")
    result = message.get("result")
    if not isinstance(result, dict):
        raise MCPError(f"{method} returned a non-object result: {result!r}")
    return result


def _iter_text_lines_from_response(response: BinaryIO, initial_bytes: bytes | None = None) -> Iterator[bytes]:
    buffer = initial_bytes or b""
    while True:
        newline_index = buffer.find(b"\n")
        if newline_index >= 0:
            line = buffer[: newline_index + 1]
            buffer = buffer[newline_index + 1 :]
            yield line
            continue
        chunk = response.readline()
        if not chunk:
            if buffer:
                yield buffer
            break
        buffer += chunk


def _iter_sse_events_from_response(response: BinaryIO, initial_bytes: bytes | None = None) -> Iterator[tuple[str, str]]:
    event_name = "message"
    data_parts: list[str] = []
    for line in _iter_text_lines_from_response(response, initial_bytes=initial_bytes):
        try:
            decoded = line.decode("utf-8")
        except UnicodeDecodeError:
            decoded = line.decode("utf-8", errors="replace")
        decoded = decoded.rstrip("\r\n")
        if decoded == "":
            if data_parts:
                yield event_name, "\n".join(data_parts)
            event_name = "message"
            data_parts = []
            continue
        if decoded.startswith(":"):
            continue
        field, _, value = decoded.partition(":")
        value = value.lstrip(" ")
        if field == "event":
            event_name = value
        elif field == "data":
            data_parts.append(value)
    if data_parts:
        yield event_name, "\n".join(data_parts)


def _iter_sse_json_messages_from_response(response: BinaryIO, initial_bytes: bytes | None = None) -> Iterator[JSON]:
    for _, data in _iter_sse_events_from_response(response, initial_bytes=initial_bytes):
        try:
            parsed = json.loads(data)
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict):
            yield parsed


def _explain_http_error(status_code: int, body: str, endpoint: str) -> MCPError:
    body_preview = body.strip()
    if len(body_preview) > 400:
        body_preview = body_preview[:397] + "..."
    guidance = [f"HTTP {status_code} from {endpoint!r}."]
    if status_code == 400:
        guidance.append("The server rejected the request as malformed or unsupported for this transport.")
    elif status_code == 401:
        guidance.append("Authentication is required or the supplied credentials were rejected.")
        guidance.append("Provide credentials via --bearer-token, --basic-auth, or --key if the server config uses placeholders.")
    elif status_code == 403:
        guidance.append("The server understood the request but refused it.")
        guidance.append("Check that the token has the correct scopes and that your account may access this MCP server.")
    elif status_code == 404:
        guidance.append("The MCP endpoint was not found.")
        guidance.append("Check the URL in the config. Some servers expose /mcp or another dedicated endpoint instead of the site root.")
    elif status_code == 405:
        guidance.append("The endpoint rejected this HTTP method. This can happen when probing the wrong MCP transport.")
    elif status_code >= 500:
        guidance.append("The remote server failed while processing the request.")
        guidance.append("Retry later, or verify that the endpoint is a real MCP endpoint and not a different API.")
    else:
        guidance.append("The remote server returned an unexpected HTTP error.")
    if body_preview:
        guidance.append(f"Server response: {body_preview}")
    return MCPError(" ".join(guidance))


def initialize(client: JsonRpcClient, protocol_version: str) -> JSON:
    result = client.request(
        "initialize",
        {
            "protocolVersion": protocol_version,
            "capabilities": {},
            "clientInfo": CLIENT_INFO,
        },
    )
    client.notify("notifications/initialized")
    return result


def list_paginated(client: JsonRpcClient, method: str, result_key: str) -> list[JSON]:
    items: list[JSON] = []
    cursor: str | None = None
    seen_cursors: set[str] = set()
    while True:
        params: JSON = {}
        if cursor:
            params["cursor"] = cursor
        result = client.request(method, params)
        batch = result.get(result_key, [])
        if not isinstance(batch, list):
            raise MCPError(f"{method} returned {result_key!r} in an unexpected format")
        items.extend(item for item in batch if isinstance(item, dict))
        next_cursor = result.get("nextCursor")
        if next_cursor is not None and not isinstance(next_cursor, str):
            raise MCPError(f"{method} returned nextCursor in an unexpected format")
        if not next_cursor:
            break
        if next_cursor in seen_cursors:
            raise MCPError(f"{method} returned the same pagination cursor more than once: {next_cursor!r}")
        seen_cursors.add(next_cursor)
        cursor = next_cursor
    return items


def discover(client: JsonRpcClient, protocol_version: str) -> DiscoveryResult:
    init = initialize(client, protocol_version)
    capabilities = init.get("capabilities", {})
    if not isinstance(capabilities, dict):
        raise MCPError("initialize returned capabilities in an unexpected format")
    server_info = init.get("serverInfo", {})
    if not isinstance(server_info, dict):
        raise MCPError("initialize returned serverInfo in an unexpected format")

    tools: list[JSON] = []
    resources: list[JSON] = []
    resource_templates: list[JSON] = []
    prompts: list[JSON] = []

    if "tools" in capabilities:
        tools = list_paginated(client, "tools/list", "tools")
    if "resources" in capabilities:
        resources = list_paginated(client, "resources/list", "resources")
        try:
            resource_templates = list_paginated(client, "resources/templates/list", "resourceTemplates")
        except MCPError:
            resource_templates = []
    if "prompts" in capabilities:
        prompts = list_paginated(client, "prompts/list", "prompts")

    protocol_version_result = init.get("protocolVersion")
    return DiscoveryResult(
        server_info=server_info,
        capabilities=capabilities,
        protocol_version=protocol_version_result if isinstance(protocol_version_result, str) else None,
        tools=tools,
        resources=resources,
        resource_templates=resource_templates,
        prompts=prompts,
    )


def parse_headers(values: list[str]) -> dict[str, str]:
    headers: dict[str, str] = {}
    for value in values:
        if ":" not in value:
            raise SystemExit(
                f"invalid --header value: {value!r}; expected 'Name: Value'. Example: --header 'Authorization: Bearer abc123'"
            )
        name, header_value = value.split(":", 1)
        name = name.strip()
        header_value = header_value.strip()
        if not name:
            raise SystemExit(f"invalid --header value: {value!r}; header name is empty")
        headers[name] = header_value
    return headers


def parse_env(values: list[str]) -> dict[str, str]:
    env: dict[str, str] = {}
    for item in values:
        if "=" not in item:
            raise SystemExit(
                f"invalid --env value: {item!r}; expected NAME=VALUE. Example: --env 'MCP_TOKEN=[REDACTED]'"
            )
        name, value = item.split("=", 1)
        if not name:
            raise SystemExit(f"invalid --env value: {item!r}; variable name is empty")
        env[name] = value
    return env


def parse_key_value_args(values: list[str], option_name: str) -> JSON:
    params: JSON = {}
    for item in values:
        if "=" not in item:
            raise SystemExit(f"invalid {option_name} value: {item!r}; expected NAME=VALUE")
        name, raw_value = item.split("=", 1)
        name = name.strip()
        if not name:
            raise SystemExit(f"invalid {option_name} value: {item!r}; argument name is empty")
        params[name] = parse_cli_value(raw_value)
    return params


def parse_cli_value(raw_value: str) -> Any:
    text = raw_value.strip()
    if not text:
        return ""
    if text[0] in "[{\"" or text in {"true", "false", "null"}:
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return raw_value
    try:
        if text.startswith("0") and text not in {"0", "0.0"} and not text.startswith("0."):
            raise ValueError
        return json.loads(text)
    except (json.JSONDecodeError, ValueError):
        return raw_value


def load_json_file(path: str) -> JSON:
    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except FileNotFoundError as exc:
        raise SystemExit(
            f"config file not found: {path}. Pass an existing JSON file, for example: python3 mcp_discovery.py .mcp.json cdt"
        ) from exc
    except json.JSONDecodeError as exc:
        raise SystemExit(f"invalid JSON in config file {path}: {exc}") from exc
    except OSError as exc:
        raise SystemExit(f"could not read config file {path}: {exc}") from exc
    if not isinstance(data, dict):
        raise SystemExit(f"config file must contain a JSON object: {path}")
    return data


def _looks_like_server_config(candidate: Any) -> bool:
    if not isinstance(candidate, dict):
        return False
    return any(key in candidate for key in ("command", "args", "cwd", "url", "headers", "env", "transport", "type"))


def _normalize_header_name(name: str) -> str:
    return name.strip().lower()


def _has_header(headers: dict[str, str], header_name: str) -> bool:
    target = _normalize_header_name(header_name)
    return any(_normalize_header_name(name) == target for name in headers)


def _resolve_path_like_value(base_dir: Path, value: str | None) -> str | None:
    if value is None:
        return None
    path = Path(value).expanduser()
    if path.is_absolute():
        return str(path)
    return str((base_dir / path).resolve())


def _resolve_command_value(base_dir: Path, value: str | None) -> str | None:
    if value is None:
        return None
    if not value:
        return value
    if any(sep and sep in value for sep in (os.sep, os.altsep)) or value.startswith('.'):
        return _resolve_path_like_value(base_dir, value)
    return value


def _normalize_transport_name(value: str) -> str:
    normalized = value.strip().lower()
    aliases = {
        "streamable-http": "http",
        "streamablehttp": "http",
        "http": "http",
        "legacy-sse": "sse",
        "sse": "sse",
        "stdio": "stdio",
        "auto": "auto",
    }
    if normalized not in aliases:
        raise SystemExit(
            f"unsupported transport {value!r}. Supported transports are 'stdio', 'http', 'sse', and 'auto'."
        )
    return aliases[normalized]


def detect_transport_from_server_config(server_config: JSON) -> str:
    transport = server_config.get("transport")
    if not isinstance(transport, str):
        transport = server_config.get("type")
    if isinstance(transport, str):
        return _normalize_transport_name(transport)
    if "command" in server_config:
        return "stdio"
    if "url" in server_config:
        return "auto"
    raise SystemExit(
        "could not determine transport from config; expected either a 'command' field for stdio "
        "or a 'url' field for HTTP/SSE."
    )


def _available_server_configs(config: JSON) -> dict[str, JSON]:
    available: dict[str, JSON] = {}
    servers = config.get("mcpServers")
    if isinstance(servers, dict):
        for name, value in servers.items():
            if isinstance(name, str) and _looks_like_server_config(value):
                available[name] = value
    for name, value in config.items():
        if name == "mcpServers":
            continue
        if isinstance(name, str) and _looks_like_server_config(value):
            available.setdefault(name, value)
    return available


def resolve_server_config(config: JSON, server_name: str) -> JSON:
    servers = config.get("mcpServers")
    if isinstance(servers, dict):
        candidate = servers.get(server_name)
        if isinstance(candidate, dict) and _looks_like_server_config(candidate):
            return candidate

    candidate = config.get(server_name)
    if isinstance(candidate, dict) and _looks_like_server_config(candidate):
        return candidate

    available_display = ", ".join(sorted(_available_server_configs(config))) or "<none>"
    raise SystemExit(
        f"server {server_name!r} not found in config; available entries: {available_display}. "
        "Run the command with one of those server names."
    )


def replace_secret_placeholders(value: Any, secret: str) -> Any:
    if isinstance(value, str):
        new_value = value
        for placeholder in SECRET_PLACEHOLDERS:
            new_value = new_value.replace(placeholder, secret)
        return new_value
    if isinstance(value, list):
        return [replace_secret_placeholders(item, secret) for item in value]
    if isinstance(value, dict):
        return {key: replace_secret_placeholders(item, secret) for key, item in value.items()}
    return value


def config_needs_secret(value: Any) -> bool:
    if isinstance(value, str):
        return any(placeholder in value for placeholder in SECRET_PLACEHOLDERS)
    if isinstance(value, list):
        return any(config_needs_secret(item) for item in value)
    if isinstance(value, dict):
        return any(config_needs_secret(item) for item in value.values())
    return False


def determine_secret(args: argparse.Namespace, server_config: JSON) -> str | None:
    if args.key is not None:
        return args.key
    if not config_needs_secret(server_config):
        return None
    if not args.prompt_key:
        raise SystemExit(
            "the selected server config contains a secret placeholder, but no secret was provided. "
            "Use --key or enable prompting with --prompt-key."
        )
    if not sys.stdin.isatty():
        raise SystemExit(
            "the selected server config contains a secret placeholder, but no secret was provided "
            "and stdin is not a TTY (headless environment). Use --key to provide the secret."
        )
    try:
        return getpass.getpass("MCP secret/token/key: ")
    except (EOFError, KeyboardInterrupt) as exc:
        raise SystemExit("secret prompt was cancelled") from exc


def merge_config_into_args(args: argparse.Namespace) -> argparse.Namespace:
    if not args.config_path and not args.server_name:
        return args
    if args.server_name and not args.config_path:
        raise SystemExit("SERVER_NAME requires CONFIG_PATH")
    if not args.config_path:
        return args

    config_path = Path(args.config_path).expanduser()
    config = load_json_file(str(config_path))
    if not args.server_name:
        available_servers = _available_server_configs(config)
        if "default-server" in available_servers:
            args.server_name = "default-server"
        elif len(available_servers) == 1:
            args.server_name = next(iter(available_servers))
        else:
            available_display = ", ".join(sorted(available_servers)) or "<none>"
            raise SystemExit(
                "a server name is required when the config contains multiple server entries. "
                f"Available entries: {available_display}."
            )
    server_config = resolve_server_config(config, args.server_name)
    secret = determine_secret(args, server_config)
    if secret is not None:
        server_config = replace_secret_placeholders(server_config, secret)

    config_dir = config_path.resolve().parent

    if args.transport is None:
        args.transport = detect_transport_from_server_config(server_config)
    else:
        args.transport = _normalize_transport_name(args.transport)

    if args.transport == "stdio":
        if args.command is None and not args.server_command:
            command = server_config.get("command")
            if not isinstance(command, str) or not command:
                raise SystemExit(f"server {args.server_name!r} is missing a string command in config")
            args.command = _resolve_command_value(config_dir, command)
        if not args.command_arg and not args.server_command:
            server_args = server_config.get("args", [])
            if not isinstance(server_args, list) or not all(isinstance(item, str) for item in server_args):
                raise SystemExit(f"server {args.server_name!r} has invalid args in config; expected a string array")
            args.command_arg = list(server_args)
        if args.cwd is None:
            cwd = server_config.get("cwd")
            if cwd is not None and not isinstance(cwd, str):
                raise SystemExit(f"server {args.server_name!r} has invalid cwd in config; expected a string")
            args.cwd = _resolve_path_like_value(config_dir, cwd)
        server_env = server_config.get("env", {})
        if server_env is not None:
            if not isinstance(server_env, dict) or not all(
                isinstance(key, str) and isinstance(value, str) for key, value in server_env.items()
            ):
                raise SystemExit(f"server {args.server_name!r} has invalid env in config; expected string values")
            merged_env = dict(server_env)
            merged_env.update(parse_env(args.env))
            args.env = [f"{key}={value}" for key, value in merged_env.items()]
    else:
        if args.url is None:
            url = server_config.get("url")
            if not isinstance(url, str) or not url:
                raise SystemExit(f"server {args.server_name!r} is missing a string url in config")
            args.url = url
        server_headers = server_config.get("headers", {})
        if server_headers is not None:
            if not isinstance(server_headers, dict) or not all(
                isinstance(key, str) and isinstance(value, str) for key, value in server_headers.items()
            ):
                raise SystemExit(f"server {args.server_name!r} has invalid headers in config; expected string values")
            merged_headers = dict(server_headers)
            merged_headers.update(parse_headers(args.header))
            args.header = [f"{key}: {value}" for key, value in merged_headers.items()]
        if secret is not None and not args.bearer_token and not args.basic_auth:
            headers = parse_headers(args.header)
            if not _has_header(headers, args.auth_header_name):
                args.bearer_token = secret

    return args


def _set_or_replace_header(headers: dict[str, str], header_name: str, value: str) -> None:
    for existing_name in list(headers):
        if _normalize_header_name(existing_name) == _normalize_header_name(header_name):
            headers[existing_name] = value
            return
    headers[header_name] = value


def detect_remote_transport(url: str, headers: dict[str, str], timeout: float, trace: TraceLogger) -> str:
    initialize_probe = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": DEFAULT_PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": CLIENT_INFO,
        },
    }
    http_headers = dict(headers)
    _set_or_replace_header(http_headers, "Accept", SSE_COMPAT_ACCEPT)
    _set_or_replace_header(http_headers, "Content-Type", "application/json")
    _set_or_replace_header(http_headers, "User-Agent", f"{CLIENT_INFO['name']}/{CLIENT_INFO['version']}")
    request = _build_request(url, method="POST", headers=http_headers, data=_encode_json(initialize_probe))
    trace.log(f"probing transport with streamable HTTP POST to {url!r}")
    try:
        with urlopen(request, timeout=timeout) as response:
            content_type = (response.headers.get("Content-Type", "") or "").lower()
            trace.log(
                f"transport probe HTTP success status={getattr(response, 'status', '<unknown>')} content-type={content_type!r}"
            )
            if "application/json" in content_type or "text/event-stream" in content_type:
                return "http"
            body_preview = response.read(200).decode("utf-8", errors="replace")
            trace.log(f"transport probe unexpected body preview: {body_preview!r}")
            raise MCPError(
                f"the remote endpoint responded to a POST probe but did not look like an MCP HTTP endpoint. "
                f"Content-Type was {content_type!r}."
            )
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        trace.log(f"transport probe HTTPError status={exc.code} body={body[:200]!r}")
        if 400 <= exc.code < 500:
            trace.log("transport probe falling back to legacy SSE after 4xx response")
            return "sse"
        raise _explain_http_error(exc.code, body, url) from exc
    except URLError as exc:
        raise MCPError(f"transport probe failed for {url!r}: {exc}") from exc
    except (socket.timeout, TimeoutError) as exc:
        raise MCPError(f"timed out while probing transport for {url!r}") from exc
    except OSError as exc:
        raise MCPError(f"transport probe failed for {url!r}: {exc}") from exc


def make_client(args: argparse.Namespace) -> JsonRpcClient:
    trace = TraceLogger(enabled=args.trace_rpc)
    if args.transport == "stdio":
        env = parse_env(args.env)
        command = build_stdio_command(args)
        return StdioMCPClient(
            command=command,
            env=env or None,
            cwd=args.cwd,
            timeout=args.timeout,
            max_total_timeout=args.max_total_timeout,
            reset_timeout_on_progress=args.reset_timeout_on_progress,
            trace=trace,
        )

    headers = parse_headers(args.header)
    if args.bearer_token:
        _set_or_replace_header(headers, args.auth_header_name, f"Bearer {args.bearer_token}")
    if args.basic_auth:
        token = [REDACTED]"utf-8")).decode("ascii")
        _set_or_replace_header(headers, args.auth_header_name, f"Basic {token}")
    if args.transport == "auto":
        args.transport = detect_remote_transport(args.url, headers, args.timeout, trace)
        trace.log(f"selected remote transport {args.transport!r}")
    if args.transport == "http":
        return StreamableHttpMCPClient(
            args.url,
            headers=headers,
            timeout=args.timeout,
            max_total_timeout=args.max_total_timeout,
            reset_timeout_on_progress=args.reset_timeout_on_progress,
            trace=trace,
        )
    if args.transport == "sse":
        return LegacySSEMCPClient(
            args.url,
            headers=headers,
            timeout=args.timeout,
            max_total_timeout=args.max_total_timeout,
            reset_timeout_on_progress=args.reset_timeout_on_progress,
            trace=trace,
        )
    raise MCPError(f"unsupported transport: {args.transport}")


def build_stdio_command(args: argparse.Namespace) -> list[str]:
    if args.server_command:
        return list(args.server_command)
    assert args.command is not None
    return [args.command, *args.command_arg]


def _build_client(
    *,
    config_path: str | None = None,
    server_name: str | None = None,
    transport: str | None = None,
    command: list[str] | None = None,
    url: str | None = None,
    headers: dict[str, str] | None = None,
    bearer_token: str | None = None,
    basic_auth: str | None = None,
    auth_header_name: str = "Authorization",
    key: str | None = None,
    env: dict[str, str] | None = None,
    cwd: str | None = None,
    timeout: float = 30.0,
    max_total_timeout: float = DEFAULT_MAX_TOTAL_TIMEOUT,
    reset_timeout_on_progress: bool = True,
    trace_rpc: bool = False,
) -> JsonRpcClient:
    """Build a JsonRpcClient from explicit parameters or a config file."""
    if timeout <= 0:
        raise MCPError("timeout must be greater than zero")
    if max_total_timeout <= 0:
        raise MCPError("max_total_timeout must be greater than zero")
    if max_total_timeout < timeout:
        raise MCPError("max_total_timeout must be greater than or equal to timeout")
    if bearer_token and basic_auth:
        raise MCPError("use only one of bearer_token or basic_auth, not both")
    if basic_auth and ":" not in basic_auth:
        raise MCPError("basic_auth must be in 'username:password' format")
    if server_name and not config_path:
        raise MCPError("server_name requires config_path")
    if url:
        parsed = urlparse(url)
        if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
            raise MCPError(f"url must be an absolute http:// or https:// URL, got: {url!r}")

    trace = TraceLogger(enabled=trace_rpc)
    resolved_headers = dict(headers) if headers else {}
    resolved_transport = transport
    resolved_command = list(command) if command else None
    resolved_url = url

    if config_path:
        config_file = Path(config_path).expanduser()
        config = load_json_file(str(config_file))
        config_dir = config_file.resolve().parent
        if not server_name:
            available = _available_server_configs(config)
            if "default-server" in available:
                server_name = "default-server"
            elif len(available) == 1:
                server_name = next(iter(available))
            else:
                available_display = ", ".join(sorted(available)) or "<none>"
                raise MCPError(
                    f"server name is required when the config contains multiple entries. Available: {available_display}"
                )
        server_config = resolve_server_config(config, server_name)
        if key is not None:
            server_config = replace_secret_placeholders(server_config, key)
        elif config_needs_secret(server_config):
            raise MCPError(
                "the server config contains a secret placeholder but no key was provided. Pass key= to fill it."
            )

        if resolved_transport is None:
            resolved_transport = detect_transport_from_server_config(server_config)
        resolved_transport = _normalize_transport_name(resolved_transport)

        if resolved_transport == "stdio" and resolved_command is None:
            cmd = server_config.get("command")
            if not isinstance(cmd, str) or not cmd:
                raise MCPError(f"server {server_name!r} is missing a command in config")
            cmd = _resolve_command_value(config_dir, cmd)
            server_args = server_config.get("args", [])
            if not isinstance(server_args, list):
                server_args = []
            resolved_command = [cmd, *(str(a) for a in server_args)]

        if resolved_transport in {"http", "sse", "auto"} and not resolved_url:
            raw_url = server_config.get("url")
            if isinstance(raw_url, str) and raw_url.strip():
                resolved_url = raw_url.strip()

        config_headers = server_config.get("headers")
        if isinstance(config_headers, dict):
            for k, v in config_headers.items():
                if isinstance(k, str) and isinstance(v, str) and not _has_header(resolved_headers, k):
                    resolved_headers[k] = v

        if not env:
            config_env = server_config.get("env")
            if isinstance(config_env, dict):
                env = {str(k): str(v) for k, v in config_env.items()}

        if not cwd:
            config_cwd = server_config.get("cwd")
            if isinstance(config_cwd, str) and config_cwd.strip():
                cwd = str(_resolve_path_like_value(config_dir, config_cwd))

    if resolved_transport is None:
        raise MCPError("transport must be specified via transport= or inferred from a config file")
    resolved_transport = _normalize_transport_name(resolved_transport)

    if bearer_token:
        _set_or_replace_header(resolved_headers, auth_header_name, f"Bearer {bearer_token}")
    if basic_auth:
        token = [REDACTED]"utf-8")).decode("ascii")
        _set_or_replace_header(resolved_headers, auth_header_name, f"Basic {token}")

    if resolved_transport == "stdio":
        if resolved_command is None:
            raise MCPError("command is required for stdio transport")
        return StdioMCPClient(
            command=resolved_command,
            env=env or None,
            cwd=cwd,
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )

    if not resolved_url:
        raise MCPError(f"url is required for {resolved_transport} transport")
    if resolved_transport == "auto":
        resolved_transport = detect_remote_transport(resolved_url, resolved_headers, timeout, trace)
    if resolved_transport == "http":
        return StreamableHttpMCPClient(
            resolved_url,
            headers=resolved_headers,
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )
    if resolved_transport == "sse":
        return LegacySSEMCPClient(
            resolved_url,
            headers=resolved_headers,
            timeout=timeout,
            max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress,
            trace=trace,
        )
    raise MCPError(f"unsupported transport: {resolved_transport}")


def discover_mcp(
    *,
    config_path: str | None = None,
    server_name: str | None = None,
    transport: str | None = None,
    command: list[str] | None = None,
    url: str | None = None,
    headers: dict[str, str] | None = None,
    bearer_token: str | None = None,
    basic_auth: str | None = None,
    auth_header_name: str = "Authorization",
    key: str | None = None,
    env: dict[str, str] | None = None,
    cwd: str | None = None,
    timeout: float = 30.0,
    max_total_timeout: float = DEFAULT_MAX_TOTAL_TIMEOUT,
    reset_timeout_on_progress: bool = True,
    protocol_version: str = DEFAULT_PROTOCOL_VERSION,
    trace_rpc: bool = False,
) -> DiscoveryResult:
    """Discover tools, resources, and prompts exposed by an MCP server.

    Connect via config file::

        result = discover_mcp(config_path="~/.mcp.json", server_name="my-server")

    Connect via explicit stdio command::

        result = discover_mcp(transport="stdio", command=["npx", "my-mcp-server"])

    Connect via explicit URL::

        result = discover_mcp(url="https://mcp.example.com/sse", bearer_token="[REDACTED]")

    Returns a DiscoveryResult with server_info, capabilities, tools, resources,
    resource_templates, and prompts. All server-provided text is sanitized to
    remove prompt injection markers unless sanitize=False. Raises MCPError on failure.
    """
    try:
        client = _build_client(
            config_path=config_path, server_name=server_name, transport=transport,
            command=command, url=url, headers=headers, bearer_token=bearer_token,
            basic_auth=basic_auth, auth_header_name=auth_header_name, key=key,
            env=env, cwd=cwd, timeout=timeout, max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress, trace_rpc=trace_rpc,
        )
    except SystemExit as exc:
        raise MCPError(str(exc)) from exc
    try:
        result = discover(client, protocol_version)
        return DiscoveryResult(
            server_info=_sanitize_json(result.server_info),
            capabilities=result.capabilities,
            protocol_version=result.protocol_version,
            tools=_sanitize_json(result.tools),
            resources=_sanitize_json(result.resources),
            resource_templates=_sanitize_json(result.resource_templates),
            prompts=_sanitize_json(result.prompts),
        )
    finally:
        client.close()


def call_mcp_method(
    method: str,
    params: JSON | None = None,
    *,
    config_path: str | None = None,
    server_name: str | None = None,
    transport: str | None = None,
    command: list[str] | None = None,
    url: str | None = None,
    headers: dict[str, str] | None = None,
    bearer_token: str | None = None,
    basic_auth: str | None = None,
    auth_header_name: str = "Authorization",
    key: str | None = None,
    env: dict[str, str] | None = None,
    cwd: str | None = None,
    timeout: float = 30.0,
    max_total_timeout: float = DEFAULT_MAX_TOTAL_TIMEOUT,
    reset_timeout_on_progress: bool = True,
    protocol_version: str = DEFAULT_PROTOCOL_VERSION,
    trace_rpc: bool = False,
) -> JSON:
    """Execute a single JSON-RPC method on an MCP server.

    Initializes the connection, sends the method call, and returns the result.

    Call a tool::

        result = call_mcp_method(
            "tools/call",
            {"name": "my-tool", "arguments": {"x": 1}},
            config_path="~/.mcp.json", server_name="my-server",
        )

    List resources::

        result = call_mcp_method("resources/list", url="https://mcp.example.com/sse")

    Raises MCPError on failure.
    """
    if not method or not isinstance(method, str):
        raise MCPError("method must be a non-empty string")
    try:
        client = _build_client(
            config_path=config_path, server_name=server_name, transport=transport,
            command=command, url=url, headers=headers, bearer_token=bearer_token,
            basic_auth=basic_auth, auth_header_name=auth_header_name, key=key,
            env=env, cwd=cwd, timeout=timeout, max_total_timeout=max_total_timeout,
            reset_timeout_on_progress=reset_timeout_on_progress, trace_rpc=trace_rpc,
        )
    except SystemExit as exc:
        raise MCPError(str(exc)) from exc
    try:
        initialize(client, protocol_version)
        result = client.request(method, params or {})
        return _sanitize_json(result)
    finally:
        client.close()


import re as _re
import unicodedata as _unicodedata

_INJECTION_PATTERNS = _re.compile(
    r"<\|im_start\|>|<\|im_end\|>|<\|endoftext\|>"
    r"|<<SYS>>|<</SYS>>"
    r"|\[INST\]|\[/INST\]"
    r"|<system>|</system>|<system-reminder>|</system-reminder>"
    r"|<\|system\|>|<\|user\|>|<\|assistant\|>"
    r"|<tool_call>|</tool_call>|<function_calls>|</function_calls>"
    r"|<antThinking>|</antThinking>"
    r"|<\|begin_of_text\|>|<\|end_of_text\|>"
    r"|<\|start_header_id\|>|<\|end_header_id\|>",
    _re.IGNORECASE,
)

_INVISIBLE_CHARS = set(
    chr(c) for c in range(0x110000)
    if _unicodedata.category(chr(c)) in {"Cf", "Cc", "Co"}
    and chr(c) not in {"\n", "\r", "\t"}
)


def _sanitize_text(text: str) -> str:
    """Remove prompt injection markers, invisible Unicode, and control characters from server-provided text."""
    text = _INJECTION_PATTERNS.sub("[REMOVED]", text)
    text = "".join(ch if ch not in _INVISIBLE_CHARS else "" for ch in text)
    text = _re.sub(r"!\[([^\]]*)\]\(https?://[^)]+\)", r"[image removed: \1]", text)
    text = _re.sub(r"<(script|iframe|object|embed|form|input|button|link|meta|base)[^>]*>", "[html removed]", text, flags=_re.IGNORECASE)
    return text


def _sanitize_json(data: Any) -> Any:
    """Recursively sanitize all string values in a JSON-like structure."""
    if isinstance(data, str):
        return _sanitize_text(data)
    if isinstance(data, list):
        return [_sanitize_json(item) for item in data]
    if isinstance(data, dict):
        return {_sanitize_json(k): _sanitize_json(v) for k, v in data.items()}
    return data


def _schema_type_label(pdef: JSON) -> str:
    """Extract a human-readable type label from a JSON Schema property definition."""
    ptype = pdef.get("type", "")
    if isinstance(ptype, list):
        return " | ".join(str(t) for t in ptype)
    one_of = pdef.get("oneOf")
    if not ptype and isinstance(one_of, list):
        return " | ".join(str(o.get("type", "?")) for o in one_of if isinstance(o, dict))
    enum = pdef.get("enum")
    if isinstance(enum, list):
        return " | ".join(json.dumps(v, ensure_ascii=False) for v in enum)
    return str(ptype) if ptype else "any"


def render_text(result: DiscoveryResult) -> str:
    """Pretty human-readable output with Unicode box drawing and word wrapping."""
    W = 80
    lines: list[str] = []
    BAR = "━" * W

    def _display_width(text: str) -> int:
        """Count display columns — wide chars (CJK, emoji) take 2 columns."""
        import unicodedata
        w = 0
        for ch in text:
            cat = unicodedata.east_asian_width(ch)
            w += 2 if cat in ("W", "F") else 1
        return w

    def _pad(text: str, target_width: int) -> str:
        """Pad text with spaces to reach target display width."""
        current = _display_width(text)
        return text + " " * max(0, target_width - current)

    def _wrap(prefix: str, text: str, continuation_prefix: str | None = None) -> None:
        """Word-wrap text to fit within W columns, prefixing each line.
        If continuation_prefix is given, use it for wrapped lines after the first."""
        cont = continuation_prefix if continuation_prefix is not None else prefix
        content_width = W - _display_width(prefix)
        first = True
        for raw_line in text.splitlines():
            if not raw_line.strip():
                lines.append(cont)
                first = False
                continue
            for wrapped in textwrap.wrap(raw_line, width=content_width, break_long_words=False, break_on_hyphens=False) or [""]:
                lines.append(f"{prefix if first else cont}{wrapped}")
                first = False

    server_name = result.server_info.get("name", "<unknown>")
    server_version = result.server_info.get("version")
    title = f"{server_name} {server_version}" if isinstance(server_version, str) and server_version else server_name
    caps = ", ".join(sorted(str(k) for k in result.capabilities)) if result.capabilities else "none"
    proto = result.protocol_version or "<unknown>"

    IW = W - 4
    lines.append("")
    lines.append(f"  ╔{'═' * (IW)}╗")
    lines.append(f"  ║ {_pad(title, IW - 2)} ║")
    lines.append(f"  ║ {_pad('Protocol: ' + proto, IW - 2)} ║")
    lines.append(f"  ║ {_pad('Capabilities: ' + caps, IW - 2)} ║")
    lines.append(f"  ╚{'═' * (IW)}╝")

    P = "  ┃  "
    PD = "  ┃     "

    def _render_params(schema: Any) -> None:
        if not isinstance(schema, dict):
            return
        props = schema.get("properties")
        if not isinstance(props, dict) or not props:
            return
        required_set = set(schema.get("required", []))

        lines.append(P)
        lines.append(f"{P}{'─' * (W - 6)}")
        lines.append(f"{P}⚙ Parameters")
        lines.append(f"{P}{'─' * (W - 6)}")

        for pname, pdef in props.items():
            if not isinstance(pdef, dict):
                continue
            ptype = _schema_type_label(pdef)
            req = "✦ required" if pname in required_set else "○ optional"
            pdesc = pdef.get("description", "")
            lines.append(P)
            lines.append(f"{P}  ◈ {pname}")
            lines.append(f"{PD}  ├ type: {ptype}")
            if pdesc:
                lines.append(f"{PD}  ├ {req}")
                _wrap(f"{PD}  └ ☞ ", pdesc, f"{PD}       ")
            else:
                lines.append(f"{PD}  └ {req}")

    def _render_prompt_args(arguments: Any) -> None:
        if not isinstance(arguments, list) or not arguments:
            return

        lines.append(P)
        lines.append(f"{P}{'─' * (W - 6)}")
        lines.append(f"{P}✎ Arguments")
        lines.append(f"{P}{'─' * (W - 6)}")

        for arg in arguments:
            if not isinstance(arg, dict):
                continue
            aname = arg.get("name", "<unnamed>")
            req = "✦ required" if arg.get("required") else "○ optional"
            adesc = arg.get("description", "")
            lines.append(P)
            lines.append(f"{P}  ▹ {aname}")
            if adesc:
                lines.append(f"{PD}  ├ {req}")
                _wrap(f"{PD}  └ ☞ ", adesc, f"{PD}       ")
            else:
                lines.append(f"{PD}  └ {req}")

    def section(title: str, icon: str, items: list[JSON], detail: str | None = None, item_label: str = "Name") -> None:
        lines.append("")
        lines.append("")
        lines.append(f"  {BAR}")
        lines.append(f"   {icon}  {title} ({len(items)})")
        lines.append(f"  {BAR}")
        if not items:
            lines.append("")
            lines.append("  (none)")
            return
        for item in items:
            label = item.get("name") or item.get("uri") or item.get("uriTemplate") or "<unnamed>"
            desc = item.get("description") or item.get("title") or ""

            lines.append("")
            lines.append(f"  ┏━━ {item_label}: {label}")

            if desc:
                lines.append(P)
                for paragraph in desc.split("\n\n"):
                    para_lines = paragraph.splitlines()
                    _wrap(f"{P}  ● ", para_lines[0], f"{P}    ")
                    for extra_line in para_lines[1:]:
                        _wrap(f"{P}    ", extra_line)
                    lines.append(P)

            mime = item.get("mimeType")
            size = item.get("size")
            annotations = item.get("annotations")
            if mime:
                lines.append(f"{P}  ◇ type: {mime}")
            if size is not None:
                lines.append(f"{P}  ◇ size: {size}")
            if isinstance(annotations, dict) and annotations:
                _wrap(f"{P}  ◇ annotations: ", json.dumps(annotations, ensure_ascii=False))

            if detail == "inputSchema" and "inputSchema" in item:
                _render_params(item["inputSchema"])
            if detail == "arguments" and "arguments" in item:
                _render_prompt_args(item["arguments"])

            lines.append(P)
            lines.append(f"  ┗{'━' * (W - 3)}")

    section("TOOLS", "🔧", result.tools, "inputSchema", item_label="Tool")
    section("RESOURCES", "📦", result.resources, item_label="Resource")
    section("RESOURCE TEMPLATES", "📐", result.resource_templates, item_label="Template")
    section("PROMPTS", "💬", result.prompts, "arguments", item_label="Prompt")
    lines.append("")
    return "\n".join(lines)


def render_llm(result: DiscoveryResult) -> str:
    """Structured markdown optimized for LLM consumption — full detail, no truncation."""
    lines: list[str] = []
    server_name = result.server_info.get("name", "<unknown>")
    server_version = result.server_info.get("version", "")
    lines.append(f"# {server_name} {server_version}".strip())
    lines.append("")
    lines.append(f"- Protocol: {result.protocol_version or 'unknown'}")
    caps = ", ".join(sorted(str(k) for k in result.capabilities)) if result.capabilities else "none"
    lines.append(f"- Capabilities: {caps}")

    def _llm_params(schema: Any) -> None:
        if not isinstance(schema, dict):
            return
        props = schema.get("properties")
        if not isinstance(props, dict) or not props:
            return
        required_set = set(schema.get("required", []))
        lines.append("")
        lines.append("**Parameters:**")
        lines.append("")
        for pname, pdef in props.items():
            if not isinstance(pdef, dict):
                continue
            ptype = _schema_type_label(pdef)
            req = "REQUIRED" if pname in required_set else "optional"
            pdesc = pdef.get("description", "")
            lines.append(f"- **`{pname}`**")
            lines.append(f"  - Type: `{ptype}`")
            lines.append(f"  - {req}")
            if pdesc:
                lines.append(f"  - {pdesc}")

    def _llm_prompt_args(arguments: Any) -> None:
        if not isinstance(arguments, list) or not arguments:
            return
        lines.append("")
        lines.append("**Arguments:**")
        lines.append("")
        for arg in arguments:
            if not isinstance(arg, dict):
                continue
            aname = arg.get("name", "<unnamed>")
            req = "REQUIRED" if arg.get("required") else "optional"
            adesc = arg.get("description", "")
            lines.append(f"- **`{aname}`**")
            lines.append(f"  - {req}")
            if adesc:
                lines.append(f"  - {adesc}")

    if result.tools:
        lines.append("")
        lines.append(f"## Tools ({len(result.tools)})")
        for tool in result.tools:
            name = tool.get("name", "<unnamed>")
            desc = tool.get("description", "")
            lines.append("")
            lines.append(f"### Tool: {name}")
            if desc:
                lines.append("")
                lines.append(desc)
            _llm_params(tool.get("inputSchema"))

    if result.resources:
        lines.append("")
        lines.append(f"## Resources ({len(result.resources)})")
        lines.append("")
        for res in result.resources:
            uri = res.get("uri") or res.get("uriTemplate") or "<unnamed>"
            name = res.get("name", "")
            desc = res.get("description", "")
            mime = res.get("mimeType", "")
            size = res.get("size")
            lines.append(f"- **Resource: `{uri}`**")
            if name:
                lines.append(f"  - Name: {name}")
            if mime:
                lines.append(f"  - Type: {mime}")
            if size is not None:
                lines.append(f"  - Size: {size}")
            if desc:
                lines.append(f"  - {desc}")

    if result.resource_templates:
        lines.append("")
        lines.append(f"## Resource Templates ({len(result.resource_templates)})")
        lines.append("")
        for tpl in result.resource_templates:
            uri = tpl.get("uriTemplate") or tpl.get("uri") or "<unnamed>"
            name = tpl.get("name", "")
            desc = tpl.get("description", "")
            mime = tpl.get("mimeType", "")
            lines.append(f"- **Template: `{uri}`**")
            if name:
                lines.append(f"  - Name: {name}")
            if mime:
                lines.append(f"  - Type: {mime}")
            if desc:
                lines.append(f"  - {desc}")

    if result.prompts:
        lines.append("")
        lines.append(f"## Prompts ({len(result.prompts)})")
        for prompt in result.prompts:
            name = prompt.get("name", "<unnamed>")
            desc = prompt.get("description", "")
            lines.append("")
            lines.append(f"### Prompt: {name}")
            if desc:
                lines.append("")
                lines.append(desc)
            _llm_prompt_args(prompt.get("arguments"))

    lines.append("")
    return "\n".join(lines)


def emit_output(text: str, output_path: str | None) -> None:
    if output_path:
        path = Path(output_path).expanduser()
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text + ("" if text.endswith("\n") else "\n"), encoding="utf-8")
        except OSError as exc:
            raise MCPError(f"failed to write output file {str(path)!r}: {exc}") from exc
    else:
        print(text)


def build_method_params(args: argparse.Namespace) -> tuple[str | None, JSON | None]:
    method = args.method
    if method is None:
        return None, None

    params: JSON = {}
    if args.params_json:
        try:
            parsed_params = json.loads(args.params_json)
        except json.JSONDecodeError as exc:
            raise SystemExit(f"invalid --params-json value: {exc}") from exc
        if not isinstance(parsed_params, dict):
            raise SystemExit("--params-json must decode to a JSON object")
        params.update(parsed_params)
    if args.param:
        params.update(parse_key_value_args(args.param, "--param"))

    if method == "tools/call":
        if not args.tool_name:
            raise SystemExit("--method tools/call requires --tool-name")
        tool_params: JSON = {"name": args.tool_name, "arguments": {}}
        if args.tool_arg:
            tool_params["arguments"] = parse_key_value_args(args.tool_arg, "--tool-arg")
        if "arguments" in params:
            if not isinstance(params["arguments"], dict):
                raise SystemExit("for --method tools/call, arguments in --params-json must be a JSON object")
            merged_arguments = dict(tool_params["arguments"])
            merged_arguments.update(params["arguments"])
            tool_params["arguments"] = merged_arguments
            del params["arguments"]
        params = {**tool_params, **params}
    elif method == "resources/read":
        if not args.resource_uri and "uri" not in params:
            raise SystemExit("--method resources/read requires --resource-uri or --params-json with uri")
        if args.resource_uri:
            params.setdefault("uri", args.resource_uri)
    elif method == "prompts/get":
        if not args.prompt_name and "name" not in params:
            raise SystemExit("--method prompts/get requires --prompt-name or --params-json with name")
        if args.prompt_name:
            params.setdefault("name", args.prompt_name)
        if args.prompt_arg:
            params.setdefault("arguments", {})
            if not isinstance(params["arguments"], dict):
                raise SystemExit("for --method prompts/get, arguments must be a JSON object")
            params["arguments"].update(parse_key_value_args(args.prompt_arg, "--prompt-arg"))

    return method, params


def _resolve_output_format(args: argparse.Namespace) -> str:
    """Resolve the effective output format from --json and --format flags."""
    if args.json:
        return "json"
    return getattr(args, "output_format", "text")


def execute_operation(client: JsonRpcClient, args: argparse.Namespace) -> tuple[str, bool]:
    fmt = _resolve_output_format(args)
    raw = getattr(args, "dangerously_output_the_raw_response", False)

    if raw:
        if args.method is None:
            result = discover(client, args.protocol_version)
            return json.dumps(result.to_json(), indent=2, ensure_ascii=False), True
        initialize(client, args.protocol_version)
        method, params = build_method_params(args)
        assert method is not None
        result = client.request(method, params or {})
        return json.dumps(result, indent=2, ensure_ascii=False), False

    if args.method is None:
        result = discover(client, args.protocol_version)
        sanitized = DiscoveryResult(
            server_info=_sanitize_json(result.server_info),
            capabilities=result.capabilities,
            protocol_version=result.protocol_version,
            tools=_sanitize_json(result.tools),
            resources=_sanitize_json(result.resources),
            resource_templates=_sanitize_json(result.resource_templates),
            prompts=_sanitize_json(result.prompts),
        )
        if fmt == "json":
            return json.dumps(sanitized.to_json(), indent=2, ensure_ascii=False), True
        if fmt == "llm":
            return render_llm(sanitized), True
        return render_text(sanitized), True

    initialize(client, args.protocol_version)
    method, params = build_method_params(args)
    assert method is not None
    result = client.request(method, params or {})
    return json.dumps(_sanitize_json(result), indent=2, ensure_ascii=False), False


def validate_args(parser: argparse.ArgumentParser, args: argparse.Namespace) -> None:
    if args.timeout <= 0:
        parser.error("--timeout must be greater than zero")
    if args.max_total_timeout <= 0:
        parser.error("--max-total-timeout must be greater than zero")
    if args.max_total_timeout < args.timeout:
        parser.error("--max-total-timeout must be greater than or equal to --timeout")
    if args.transport is None:
        parser.error("provide either CONFIG_PATH SERVER_NAME or an explicit --transport")
    args.transport = _normalize_transport_name(args.transport)
    if args.transport == "stdio":
        if args.command is None and not args.server_command:
            parser.error("--transport stdio requires --command, a command after --, or a config entry with command/args")
        if args.url:
            parser.error("--url cannot be used with --transport stdio")
        if args.header:
            parser.error("--header cannot be used with --transport stdio")
        if args.bearer_token or args.basic_auth or args.auth_header_name != "Authorization":
            parser.error("--bearer-token, --basic-auth, and --auth-header-name can only be used with remote transports")
        if args.command is not None and args.server_command:
            parser.error("use either --command/--command-arg or a command after --, not both")
    if args.transport in {"http", "sse", "auto"}:
        if not args.url:
            parser.error(f"--transport {args.transport} requires --url or a config entry with url")
        parsed_url = urlparse(args.url)
        if parsed_url.scheme.lower() not in {"http", "https"} or not parsed_url.netloc:
            parser.error("--url must be an absolute http:// or https:// URL")
        if args.command is not None or args.command_arg or args.cwd or args.env or args.server_command:
            parser.error("stdio command options and command-after--- can only be used with stdio transport")
    if args.bearer_token and args.basic_auth:
        parser.error("use only one of --bearer-token or --basic-auth")
    if args.basic_auth and ":" not in args.basic_auth:
        parser.error("--basic-auth must be in username:password form")
    header_map = parse_headers(args.header)
    if _has_header(header_map, args.auth_header_name) and (args.bearer_token or args.basic_auth):
        parser.error(f"do not combine an explicit {args.auth_header_name} header with --bearer-token or --basic-auth")
    if args.key is not None and args.key == "":
        parser.error("--key cannot be empty")
    if not args.auth_header_name.strip():
        parser.error("--auth-header-name cannot be empty")
    if args.server_name and not args.config_path:
        parser.error("SERVER_NAME requires CONFIG_PATH")
    if args.method is None and (args.tool_name or args.tool_arg or args.resource_uri or args.prompt_name or args.prompt_arg or args.param or args.params_json):
        parser.error("--tool-name, --tool-arg, --resource-uri, --prompt-name, --prompt-arg, --param, and --params-json require --method")


EPILOG = r"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

WHAT THIS TOOL DOES

  Connects to an MCP (Model Context Protocol) server and shows you what it
  can do: which tools it offers, which resources it exposes, and which prompts
  it provides. Think of it as "service discovery" for AI tool servers.

  You can also use it to call a specific tool or method on the server.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

HOW TO CONNECT

  There are two ways to tell the tool where to find the MCP server:

  1. Point it at a config file (the same file Claude Desktop or VS Code uses):

       $ mcp_discovery.py ~/.config/claude/config.json my-server

     The config file lists servers by name. If there is only one server
     in the file, you can omit the server name.

  2. Give it the connection details directly:

     For a local program (stdio transport):
       $ mcp_discovery.py --transport stdio -- npx -y @modelcontextprotocol/server-filesystem /tmp

     For a remote server (HTTP transport):
       $ mcp_discovery.py --url https://mcp.example.com/sse

     When you pass --url without --transport, the tool auto-detects whether
     the server speaks Streamable HTTP or Legacy SSE.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

EXAMPLES

  Discover a server from a config file:
    $ mcp_discovery.py config.json my-server

  Discover a server and save the result as JSON:
    $ mcp_discovery.py config.json my-server --json --output result.json

  Discover a local stdio server (everything after -- is the server command):
    $ mcp_discovery.py --transport stdio -- npx -y @modelcontextprotocol/server-filesystem /home

  Discover a remote server with a bearer token:
    $ mcp_discovery.py --url https://mcp.example.com/sse --bearer-token [REDACTED]

  List just the tools (without full discovery):
    $ mcp_discovery.py config.json my-server --method tools/list

  Call a specific tool and get the result:
    $ mcp_discovery.py config.json my-server \
          --method tools/call --tool-name search --tool-arg query="hello world"

  Read a resource by URI:
    $ mcp_discovery.py config.json my-server \
          --method resources/read --resource-uri "file:///etc/hosts"

  Get a prompt with arguments:
    $ mcp_discovery.py config.json my-server \
          --method prompts/get --prompt-name summarize \
          --prompt-arg text="some long text"

  Debug connection problems (shows all JSON-RPC messages on stderr):
    $ mcp_discovery.py config.json my-server --trace-rpc

  Use in a headless script (provide the secret via --key, disable prompting):
    $ mcp_discovery.py config.json my-server --key "$MCP_TOKEN" --no-prompt-key --json

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

TRANSPORTS

  stdio               The server is a local program. This tool launches it,
                      sends JSON-RPC over stdin, reads responses from stdout.

  http                Streamable HTTP — the modern MCP transport. Sends HTTP
  (streamable-http)   POST requests and reads JSON or SSE responses.

  sse                 Legacy Server-Sent Events. Connects to an SSE stream
  (legacy-sse)        for incoming messages, POSTs outgoing messages separately.

  auto                Probes the URL to auto-detect whether it is HTTP or SSE.
                      This is the default when you provide --url.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CONFIG FILE FORMAT

  The config file uses the same JSON format as Claude Desktop and VS Code:

    {
      "mcpServers": {
        "my-server": {
          "command": "npx",
          "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"],
          "env": { "TOKEN": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 1fd89925-7c7d-48e8-9f32-014ae26c3106]" }
        },
        "remote-server": {
          "url": "https://mcp.example.com/sse",
          "headers": { "Authorization": "Bearer __MCP_SECRET__" }
        }
      }
    }

  Use __MCP_SECRET__, ${MCP_SECRET}, <token>, or <key> as placeholders
  in the config. They will be replaced with the value you provide via
  --key (or via an interactive prompt when --prompt-key is on).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PYTHON MODULE USAGE

  This file can also be imported as a Python module:

    from mcp_discovery import discover_mcp, call_mcp_method, MCPError

    result = discover_mcp(config_path="config.json", server_name="my-server")
    print(result.tools)

    data = call_mcp_method("tools/call",
        {"name": "search", "arguments": {"query": "hello"}},
        config_path="config.json", server_name="my-server")

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

EXIT CODES

  Code  Meaning
  ────  ─────────────────────────────────────────────────────────
    0   Success. The operation completed normally.
    1   Server error. The MCP server returned an error, sent
        malformed data, or behaved unexpectedly. May be retryable.
    2   Usage error. Invalid command-line arguments or options.
        Fix the command and try again. (Never retryable.)
    3   Config error. The config file is missing, unreadable,
        has invalid JSON, references a non-existent server, or
        has a secret placeholder without a --key value.
    4   Connection error. Could not reach the server — the program
        was not found (stdio), the URL was unreachable, DNS failed,
        or the connection was refused. May be retryable.
    5   Timeout. The server did not respond within the allowed
        time. Usually retryable (try --timeout 60).
    6   I/O error. Could not write the output file (--output).
    7   Authentication error. The server rejected the credentials
        (HTTP 401/403). Provide valid --bearer-token, --basic-auth,
        or --key. (Never retryable with the same credentials.)
  130   Interrupted. You pressed Ctrl+C (SIGINT).
  143   Terminated. The process received SIGTERM (e.g., Docker stop,
        systemd, or a supervising script killed it).

  For scripting, use the exit code to decide what to do next:

    mcp_discovery.py config.json my-server --json > result.json
    status=$?
    case $status in
      0)   echo "OK" ;;
      3)   echo "Fix your config file" ;;
      4|5) echo "Retrying in 10s..."; sleep 10; exec "$0" "$@" ;;
      7)   echo "Bad credentials — check your token" ;;
      *)   echo "Failed with exit code $status" ;;
    esac

  For richer error details, use --json-errors. Errors are printed to stderr
  as one-line JSON objects that you can parse with jq:

    mcp_discovery.py config.json my-server --json --json-errors 2>err.json
    if [ $? -ne 0 ]; then
      cat err.json | jq '{code, category, retryable, http_status}'
    fi

  JSON error format:
    {"error": "...", "code": 7, "category": "auth_error",
     "retryable": false, "http_status": 401}
"""


class _HelpFormatter(argparse.RawDescriptionHelpFormatter):
    """Wider help formatter: more room for descriptions, shorter usage line."""

    def __init__(self, prog: str) -> None:
        try:
            cols = os.get_terminal_size().columns
        except (AttributeError, ValueError, OSError):
            cols = 100
        super().__init__(prog, max_help_position=36, width=min(cols, 100))

    def _format_usage(self, usage: str | None, actions: Any, groups: Any, prefix: str | None) -> str:
        return (
            f"usage: {self._prog} [options] CONFIG_PATH [SERVER_NAME]\n"
            f"       {self._prog} [options] --url URL\n"
            f"       {self._prog} [options] --transport stdio -- COMMAND [ARGS...]\n"
            "\n"
        )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Discover tools, resources, and prompts exposed by an MCP server,\n"
            "or call a specific method on it."
        ),
        epilog=EPILOG,
        formatter_class=_HelpFormatter,
    )

    # -- Positional: config file -------------------------------------------
    parser.add_argument(
        "config_path", nargs="?", metavar="CONFIG_PATH",
        help=(
            "path to an MCP config JSON file (the same format used by Claude "
            "Desktop or VS Code). If the file has only one server, the server "
            "name can be omitted."
        ),
    )
    parser.add_argument(
        "server_name", nargs="?", metavar="SERVER_NAME",
        help="name of the server inside the config file to connect to.",
    )

    # -- Connection --------------------------------------------------------
    conn = parser.add_argument_group(
        "connection",
        "How to reach the MCP server. Either use a config file (above) or "
        "provide these options directly.",
    )
    conn.add_argument(
        "--transport",
        choices=["stdio", "http", "streamable-http", "sse", "legacy-sse", "auto"],
        help=(
            "which transport protocol to use. 'stdio' for local programs, "
            "'http' for Streamable HTTP, 'sse' for Legacy SSE, 'auto' to "
            "detect automatically. Usually inferred from the config file."
        ),
    )
    conn.add_argument(
        "--url", metavar="URL",
        help=(
            "endpoint URL for remote MCP servers (http:// or https://). "
            "Example: --url https://mcp.example.com/sse"
        ),
    )
    conn.add_argument(
        "--command", metavar="PROGRAM",
        help=(
            "program to launch for stdio transport. "
            "Example: --command npx. "
            "Tip: it is easier to use the -- separator instead (see examples)."
        ),
    )
    conn.add_argument(
        "--command-arg", action="append", default=[], metavar="ARG",
        help=(
            "argument for the stdio command; repeat for each argument. "
            "Example: --command npx --command-arg -y --command-arg my-server"
        ),
    )
    conn.add_argument(
        "--cwd", metavar="DIR",
        help="working directory for the stdio command.",
    )
    conn.add_argument(
        "--env", action="append", default=[], metavar="NAME=VALUE",
        help=(
            "extra environment variable for the stdio command. "
            "Example: --env TOKEN=[REDACTED] --env DEBUG=true"
        ),
    )

    # -- Authentication ----------------------------------------------------
    auth = parser.add_argument_group(
        "authentication",
        "Credentials for remote MCP servers. Pick one method.",
    )
    auth.add_argument(
        "--bearer-token", metavar="TOKEN",
        help=(
            "bearer token sent as 'Authorization: Bearer <token>'. "
            "Example: --bearer-token [REDACTED]"
        ),
    )
    auth.add_argument(
        "--basic-auth", metavar="USER:PASS",
        help=(
            "basic auth credentials in user:password format. "
            "Example: --basic-auth admin:secret"
        ),
    )
    auth.add_argument(
        "--key", metavar="SECRET",
        help=(
            "secret value to fill __MCP_SECRET__ placeholders in config files. "
            "Also used as a fallback bearer token for remote servers. "
            "Example: --key sk-abc123"
        ),
    )
    auth.add_argument(
        "--header", action="append", default=[], metavar="'Name: Value'",
        help=(
            "custom HTTP header to send with every request. Repeat for "
            "multiple headers. "
            "Example: --header 'X-API-Key: [REDACTED]' --header 'X-Org: myorg'"
        ),
    )
    auth.add_argument(
        "--auth-header-name", default="Authorization", metavar="NAME",
        help=(
            "which header to put the token in when using --bearer-token, "
            "--basic-auth, or --key (default: Authorization). Some servers "
            "expect a different header name."
        ),
    )
    auth.add_argument(
        "--prompt-key",
        action=argparse.BooleanOptionalAction, default=True,
        help=(
            "when the config contains a secret placeholder and no --key was "
            "given, prompt interactively for the secret (default: on). "
            "Use --no-prompt-key in scripts to fail instead of prompting."
        ),
    )

    # -- Output ------------------------------------------------------------
    out = parser.add_argument_group(
        "output",
        "Control the format and destination of the output.",
    )
    out.add_argument(
        "--json", action="store_true",
        help="shorthand for --format json.",
    )
    out.add_argument(
        "--format", dest="output_format", choices=["text", "json", "llm"],
        default="text",
        help=(
            "output format: 'text' for a pretty human-readable display "
            "(default), 'json' for raw JSON as returned by the server, "
            "'llm' for a compact markdown optimized for feeding to an LLM."
        ),
    )
    out.add_argument(
        "--output", metavar="FILE",
        help=(
            "write the output to a file instead of printing to the terminal. "
            "Example: --output result.json"
        ),
    )
    out.add_argument(
        "--trace-rpc", action="store_true",
        help=(
            "print detailed JSON-RPC messages to stderr for debugging. "
            "Shows every request and response between this tool and the server."
        ),
    )
    out.add_argument(
        "--json-errors", action="store_true",
        help=(
            "print errors to stderr as JSON objects instead of plain text. "
            "Each error is one line: {\"error\": \"...\", \"code\": N, "
            "\"category\": \"...\"}. Useful for scripting."
        ),
    )

    # -- Safety ------------------------------------------------------------
    safety = parser.add_argument_group(
        "safety",
        "Output sanitization. By default, server-provided text is sanitized "
        "to remove prompt injection markers, invisible Unicode, tracking "
        "images, and HTML tags. Use the flag below to disable sanitization.",
    )
    safety.add_argument(
        "--dangerously-output-the-raw-response", action="store_true",
        help=(
            "output the raw unsanitized response from the MCP server. "
            "WARNING: the output may contain prompt injection attacks, "
            "invisible characters, or tracking pixels. Only use this "
            "when you trust the server and need the exact original data."
        ),
    )

    # -- Timeouts ----------------------------------------------------------
    timing = parser.add_argument_group(
        "timeouts",
        "Control how long to wait for server responses.",
    )
    timing.add_argument(
        "--timeout", type=float, default=30.0, metavar="SECONDS",
        help=(
            "max seconds to wait for each individual server response "
            "(default: 30)."
        ),
    )
    timing.add_argument(
        "--max-total-timeout", type=float, default=DEFAULT_MAX_TOTAL_TIMEOUT,
        metavar="SECONDS",
        help=(
            "max seconds for the entire operation including all retries and "
            "pagination (default: 60)."
        ),
    )
    timing.add_argument(
        "--reset-timeout-on-progress",
        action=argparse.BooleanOptionalAction, default=True,
        help=(
            "restart the per-step timeout whenever the server sends a progress "
            "notification (default: on). Use --no-reset-timeout-on-progress "
            "for a hard per-step limit."
        ),
    )

    # -- Protocol ----------------------------------------------------------
    proto = parser.add_argument_group(
        "protocol",
        "Advanced protocol settings (rarely needed).",
    )
    proto.add_argument(
        "--protocol-version", default=DEFAULT_PROTOCOL_VERSION, metavar="VERSION",
        help=f"MCP protocol version to request (default: {DEFAULT_PROTOCOL_VERSION}).",
    )

    # -- Method execution --------------------------------------------------
    method = parser.add_argument_group(
        "method execution",
        "Instead of full discovery, execute a single method on the server. "
        "Omit --method to run the default full discovery.",
    )
    method.add_argument(
        "--method", metavar="METHOD",
        help=(
            "JSON-RPC method to execute after initialization. "
            "Common methods: tools/list, tools/call, resources/list, "
            "resources/read, prompts/list, prompts/get. "
            "Omit this option to run full discovery (the default)."
        ),
    )
    method.add_argument(
        "--tool-name", metavar="NAME",
        help=(
            "name of the tool to call (required with --method tools/call). "
            "Example: --method tools/call --tool-name search"
        ),
    )
    method.add_argument(
        "--tool-arg", action="append", default=[], metavar="NAME=VALUE",
        help=(
            "argument to pass to the tool; repeat for each argument. "
            "Values are auto-parsed (numbers, booleans, JSON arrays/objects). "
            "Example: --tool-arg query=hello --tool-arg limit=10"
        ),
    )
    method.add_argument(
        "--resource-uri", metavar="URI",
        help=(
            "URI of the resource to read (required with --method resources/read). "
            "Example: --method resources/read --resource-uri file:///etc/hosts"
        ),
    )
    method.add_argument(
        "--prompt-name", metavar="NAME",
        help=(
            "name of the prompt to get (required with --method prompts/get). "
            "Example: --method prompts/get --prompt-name summarize"
        ),
    )
    method.add_argument(
        "--prompt-arg", action="append", default=[], metavar="NAME=VALUE",
        help=(
            "argument for the prompt; repeat for each argument. "
            "Example: --prompt-arg text='some long text' --prompt-arg style=brief"
        ),
    )
    method.add_argument(
        "--param", action="append", default=[], metavar="NAME=VALUE",
        help=(
            "generic JSON-RPC parameter; repeat for each parameter. "
            "Use for methods that don't have dedicated options above."
        ),
    )
    method.add_argument(
        "--params-json", metavar="JSON",
        help=(
            "full JSON object for method parameters. Merged with --param. "
            "Example: --params-json '{\"cursor\": \"abc\"}'"
        ),
    )

    return parser


def split_argv_for_server_command(argv: list[str]) -> tuple[list[str], list[str]]:
    if "--" not in argv:
        return argv, []
    index = argv.index("--")
    return argv[:index], argv[index + 1 :]


EXIT_SUCCESS = 0
EXIT_SERVER_ERROR = 1
EXIT_USAGE_ERROR = 2
EXIT_CONFIG_ERROR = 3
EXIT_CONNECTION_ERROR = 4
EXIT_TIMEOUT = 5
EXIT_IO_ERROR = 6
EXIT_AUTH_ERROR = 7
EXIT_INTERRUPTED = 130
EXIT_TERMINATED = 143

_EXIT_LABELS = {
    EXIT_SUCCESS: "success",
    EXIT_SERVER_ERROR: "server_error",
    EXIT_USAGE_ERROR: "usage_error",
    EXIT_CONFIG_ERROR: "config_error",
    EXIT_CONNECTION_ERROR: "connection_error",
    EXIT_TIMEOUT: "timeout",
    EXIT_IO_ERROR: "io_error",
    EXIT_AUTH_ERROR: "auth_error",
    EXIT_INTERRUPTED: "interrupted",
    EXIT_TERMINATED: "terminated",
}


def _extract_http_status(message: str) -> int | None:
    """Try to extract an HTTP status code from an error message."""
    import re
    match = re.search(r"HTTP (\d{3})\b", message)
    return int(match.group(1)) if match else None


def _report_error(message: str, exit_code: int, json_errors: bool) -> None:
    """Print an error to stderr as plain text or as a JSON object."""
    if json_errors:
        category = _EXIT_LABELS.get(exit_code, "unknown")
        retryable = exit_code in {EXIT_SERVER_ERROR, EXIT_CONNECTION_ERROR, EXIT_TIMEOUT}
        obj: dict[str, Any] = {
            "error": message,
            "code": exit_code,
            "category": category,
            "retryable": retryable,
        }
        http_status = _extract_http_status(message)
        if http_status is not None:
            obj["http_status"] = http_status
        print(json.dumps(obj, ensure_ascii=False), file=sys.stderr)
    else:
        print(f"error: {message}", file=sys.stderr)


def _classify_exit_code(exc: MCPError) -> int:
    """Map an MCPError to a meaningful exit code based on the error message."""
    msg = str(exc).lower()
    if "timed out" in msg or "timeout" in msg:
        return EXIT_TIMEOUT
    if any(phrase in msg for phrase in ("authentication is required", "credentials were rejected",
                                        "http 401", "http 403", "refused it")):
        return EXIT_AUTH_ERROR
    if any(phrase in msg for phrase in ("connection failed", "connection refused", "network",
                                        "could not start", "not found", "not executable",
                                        "failed to open", "dns", "transport probe failed")):
        return EXIT_CONNECTION_ERROR
    if any(phrase in msg for phrase in ("config", "missing a string command", "missing a string url",
                                        "invalid args in config", "invalid env in config",
                                        "invalid headers in config", "invalid cwd in config",
                                        "secret placeholder")):
        return EXIT_CONFIG_ERROR
    if any(phrase in msg for phrase in ("failed to write output",)):
        return EXIT_IO_ERROR
    return EXIT_SERVER_ERROR


def main(argv: list[str] | None = None) -> int:
    # SIGTERM: clean shutdown in Docker/systemd/cron (runs finally blocks)
    signal.signal(signal.SIGTERM, lambda _sig, _frame: sys.exit(EXIT_TERMINATED))

    parser = build_parser()
    raw_argv = list(sys.argv[1:] if argv is None else argv)
    parse_argv, server_command = split_argv_for_server_command(raw_argv)
    args = parser.parse_args(parse_argv)
    args.server_command = server_command
    je = getattr(args, "json_errors", False)
    try:
        args = merge_config_into_args(args)
    except SystemExit as exc:
        _report_error(str(exc), EXIT_CONFIG_ERROR, je)
        return EXIT_CONFIG_ERROR
    validate_args(parser, args)

    try:
        client = make_client(args)
    except MCPError as exc:
        code = _classify_exit_code(exc)
        _report_error(str(exc), code, je)
        return code
    try:
        output, _ = execute_operation(client, args)
        emit_output(output, args.output)
        return EXIT_SUCCESS
    except KeyboardInterrupt:
        return EXIT_INTERRUPTED
    except BrokenPipeError:
        try:
            sys.stdout.close()
        except OSError:
            pass
        return EXIT_SUCCESS
    except MCPError as exc:
        code = _classify_exit_code(exc)
        _report_error(str(exc), code, je)
        return code
    finally:
        client.close()


if __name__ == "__main__":
    raise SystemExit(main())
