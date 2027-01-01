# TRDD-TJRFVZRC desktop refusal + tests

Checks: tsc exit 0, eslint exit 0, vitest (3 files, 20 tests) exit 0.
Neuter T1 (setSendError aliased to setError in MobileChatView): case 2 RED, restored, GREEN.
Neuter M1 (setSendError(null) removed from mobile effect): case 3 RED, restored, GREEN.
Neuter T3 (same alias in ChatView): desktop test RED, restored, GREEN.
Desktop test fit in ~45 lines (props: agent {id}, isActive); fake setInterval timers drive the poll.

## git diff
```diff
diff --git a/components/ChatView.tsx b/components/ChatView.tsx
index 20c45df99..8c557bf28 100644
--- a/components/ChatView.tsx
+++ b/components/ChatView.tsx
@@ -42,6 +42,8 @@ export default function ChatView({ agent, isActive = false }: ChatViewProps) {
   const [isLoading, setIsLoading] = useState(false)
   const [isSending, setIsSending] = useState(false)
   const [error, setError] = useState<string | null>(null)
+  // Separate from `error`: fetchMessages clears `error` at the start of every poll, which would erase a send refusal within seconds (TRDD-TJRFVZRC).
+  const [sendError, setSendError] = useState<string | null>(null)
   const [lastModified, setLastModified] = useState<string | null>(null)
   const [expandedTools, setExpandedTools] = useState<Set<string>>(new Set())
   const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
@@ -191,6 +193,9 @@ export default function ChatView({ agent, isActive = false }: ChatViewProps) {
     const hasNewMessages = messages.length > prevMessageCountRef.current
     const isInitialLoad = prevMessageCountRef.current === 0
 
+    // A send refusal is stale once the conversation has moved on.
+    if (hasNewMessages) setSendError(null)
+
     prevMessageCountRef.current = messages.length
 
     // Scroll on initial load (instant) or new messages (smooth)
@@ -208,6 +213,7 @@ export default function ChatView({ agent, isActive = false }: ChatViewProps) {
     const messageToSend = input.trim()
     setInput('')
     setIsSending(true)
+    setSendError(null)
 
     // Add to pending messages immediately for instant feedback
     const pendingMsg = { text: messageToSend, timestamp: new Date().toISOString() }
@@ -243,7 +249,7 @@ export default function ChatView({ agent, isActive = false }: ChatViewProps) {
       pendingTimersRef.current.add(fetchTimer)
     } catch (err) {
       console.error('[ChatView] Error sending message:', err)
-      setError(err instanceof Error ? err.message : 'Failed to send message')
+      setSendError(err instanceof Error ? err.message : 'Failed to send message')
       // Remove from pending and restore input on error
       setPendingMessages(prev => prev.filter(p => p.timestamp !== pendingMsg.timestamp))
       setInput(messageToSend)
@@ -352,14 +358,14 @@ export default function ChatView({ agent, isActive = false }: ChatViewProps) {
           </div>
         )}
 
-        {error && (
+        {(sendError || error) && (
           <div className="flex items-center gap-2 px-4 py-3 bg-red-900/20 border border-red-800 rounded-lg text-sm text-red-400">
             <AlertCircle className="w-4 h-4 flex-shrink-0" />
-            {error}
+            {sendError || error}
           </div>
         )}
 
-        {!isLoading && messages.length === 0 && !error && (
+        {!isLoading && messages.length === 0 && !error && !sendError && (
           <div className="flex flex-col items-center justify-center h-full text-gray-500">
             <Bot className="w-12 h-12 mb-3 opacity-50" />
             <p className="text-sm">No messages yet</p>
diff --git a/components/MobileChatView.tsx b/components/MobileChatView.tsx
index 6da847d88..de3b32b2c 100644
--- a/components/MobileChatView.tsx
+++ b/components/MobileChatView.tsx
@@ -270,6 +270,8 @@ export default function MobileChatView({ agentId, agentName }: MobileChatViewPro
   // Auto-scroll when new messages arrive
   useEffect(() => {
     if (messages.length > prevMessageCountRef.current) {
+      // A send refusal is stale once the conversation has moved on.
+      setSendError(null)
       messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
     }
     prevMessageCountRef.current = messages.length
diff --git a/tests/unit/mobile-chat-send-refusal.test.tsx b/tests/unit/mobile-chat-send-refusal.test.tsx
index 6f2afd63d..90e401f38 100644
--- a/tests/unit/mobile-chat-send-refusal.test.tsx
+++ b/tests/unit/mobile-chat-send-refusal.test.tsx
@@ -8,15 +8,18 @@ import { render, screen, waitFor, cleanup, fireEvent, act } from '@testing-libra
 import MobileChatView from '@/components/MobileChatView'
 
 const REFUSAL = "agent_not_ready: the agent's client is not running"
+// the message list the mocked poll returns; a test sets it to simulate a new message arriving
+let pollMessages: unknown[] = []
 
 describe('MobileChatView send refusal', () => {
   beforeEach(() => {
+    pollMessages = []
     window.HTMLElement.prototype.scrollIntoView = vi.fn()
     vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
       if (init?.method === 'POST') {
         return new Response(JSON.stringify({ success: false, error: REFUSAL }), { status: 409 })
       }
-      return new Response(JSON.stringify({ success: true, messages: [] }), { status: 200 })
+      return new Response(JSON.stringify({ success: true, messages: pollMessages }), { status: 200 })
     }))
   })
   afterEach(() => {
@@ -51,6 +54,20 @@ describe('MobileChatView send refusal', () => {
       document.dispatchEvent(new Event('visibilitychange'))
     })
     await waitFor(() => expect(get.mock.calls.filter(c => c[1]?.method !== 'POST').length).toBeGreaterThan(before))
+    // let the poll's response be consumed and React flush its state updates, so a poll that wrongly used setError would already have replaced the notice
+    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
+    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
     expect(screen.getByText(REFUSAL)).toBeTruthy()
   })
+
+  it('drops the refusal once a new message arrives', async () => {
+    await sendRefused()
+    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
+    pollMessages = [{ type: 'assistant', uuid: 'm1', message: { role: 'assistant', content: 'hi there' } }]
+    await act(async () => {
+      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
+      document.dispatchEvent(new Event('visibilitychange'))
+    })
+    await waitFor(() => expect(screen.queryByText(REFUSAL)).toBeNull())
+  })
 })
```
New file: tests/unit/chat-view-send-refusal.test.tsx
