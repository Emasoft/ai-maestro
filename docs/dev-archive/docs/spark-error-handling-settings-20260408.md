# Quick Fix Instructions: Error Handling in Settings Components
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `components/settings/GlobalElementsSection.tsx`
- Line(s): 226
- Change: `.catch(() => {})` replaced with `.catch((err) => { console.error('Failed to load element content:', err) })` on navigate-to-element content fetch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/settings/GlobalElementsSection.tsx`
- Line(s): 760
- Change: `.catch(() => {})` replaced with `.catch((err) => { console.error('Failed to load element content:', err) })` on expand-element content fetch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/settings/GlobalElementsSection.tsx`
- Line(s): 821
- Change: `catch { /* ignore */ }` replaced with `catch (err) { console.error('Failed to remove element:', err) }` on remove-element API call
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `components/settings/GlobalElementsSection.tsx`
- Line(s): 864
- Change: `.catch(() => {})` replaced with `.catch((err) => { console.error('Failed to load script source:', err) })` on View Script fetch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `components/settings/GlobalElementsSection.tsx`
- Line(s): 891
- Change: `.catch(() => {})` replaced with `.catch((err) => { console.error('Failed to discover MCP tools:', err) })` on MCP tools discovery fetch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `components/settings/HostsSection.tsx`
- Line(s): 161
- Change: Empty `catch {` replaced with `catch (err) { console.error(\`Health check failed for ${host.id}:\`, err); ... }` on checkHealthWithoutSettingChecking
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/settings/GlobalElementsSection.tsx` - Added console.error to 5 swallowed catch blocks (element content, remove-element, script source, MCP tools)
2. `components/settings/HostsSection.tsx` - Added console.error to 1 empty catch block (health check)

## Files Not Modified (no issues found)
- `components/HostsSettings.tsx` - All catch blocks already properly set error state or console.error

## Notes
- `HostsSection.tsx` line 340 (`catch {}` in `formatDate`) intentionally returns 'Unknown' for invalid dates -- correct pattern, not changed.
- `HostsSection.tsx` line 628 (`catch { /* copy failed silently */ }`) for clipboard copy -- acceptable pattern for non-critical clipboard operation, not changed.
- `GlobalElementsSection.tsx` line 874 (`catch { return null }`) for JSON.parse in a render helper -- correct pattern, returns null to indicate parse failure, not changed.
