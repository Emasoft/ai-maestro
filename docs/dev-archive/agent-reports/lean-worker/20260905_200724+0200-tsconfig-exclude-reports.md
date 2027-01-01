# tsconfig exclude reports/ - fix

Before: 2 stray /reports/ files in tsc program
After: 0

tsc --noEmit rc=0, error TS count=0

```diff
diff --git a/tsconfig.json b/tsconfig.json
index 02e6f83b..4de4bd67 100644
--- a/tsconfig.json
+++ b/tsconfig.json
@@ -33,6 +33,7 @@
     "scripts_dev",
     "docs_dev",
     "builds_dev",
-    "reports_dev"
+    "reports_dev",
+    "reports"
   ]
 }
```

Doc files referencing reports_dev in .claude/rules, CLAUDE.md, docs: none found
