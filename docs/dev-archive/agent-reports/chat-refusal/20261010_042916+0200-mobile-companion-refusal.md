# mobile/companion refusal
checks: tsc exit=0, eslint exit=0, vitest restored exit=0 (2 passed); neuter (setSendError dropped in !res.ok): exit=1, both tests failed
```diff
--- a/MobileChatView.tsx
+++ b/MobileChatView.tsx
@@ -331,7 +331,7 @@
       })
       if (!res.ok) {
         const data = await res.json().catch(() => ({}))
-        void data
+        setSendError(data.error || 'Failed to send message')
         setInput(text)
       } else {
         // Burst re-polls to catch the response as soon as it's written
```
```diff
--- a/page.tsx
+++ b/page.tsx
@@ -1106,9 +1106,15 @@
       } else {
         const data = await res.json().catch(() => ({}))
         console.error('[CompanionInput] Send failed:', data.error || res.statusText)
+        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
+        setFeedback(data.error || 'Failed to send')
+        feedbackTimerRef.current = setTimeout(() => setFeedback(null), 6000)
       }
     } catch (err) {
       console.error('[CompanionInput] Send error:', err)
+      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
+      setFeedback('Failed to send')
+      feedbackTimerRef.current = setTimeout(() => setFeedback(null), 6000)
     } finally {
       setSending(false)
     }
```
test file: tests/unit/mobile-chat-send-refusal.test.tsx (new)
