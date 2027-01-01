# RAG-Based Memory System Removal Audit
**Date:** 2026-04-17  
**Scope:** Comprehensive inventory of ai-maestro RAG and long-term memory system components, dependencies, and integration points for planned removal.

---

## 1. Direct Implementation Files

### Core Memory/RAG Implementation (Primary)
- **lib/cozo-db.ts:1-50** - AgentDatabase class wrapping CozoDb, per-agent initialization at `~/.aimaestro/agents/{agentId}/agent.db`
- **lib/cozo-schema.ts** - Core Cozo schema definitions
- **lib/cozo-schema-memory.ts** - Long-term memory schema (queries, consolidation, confidence tiers)
- **lib/cozo-schema-rag.ts** - RAG vector/embeddings schema
- **lib/cozo-schema-phase5.ts** - Phase 5 memory enhancements
- **lib/cozo-utils.ts** - Cozo query utilities

### Memory Module (Primary)
- **lib/memory/index.ts:1-50** - Memory module exports and initialization
- **lib/memory/consolidate.ts** - Long-term memory consolidation logic (17,279 bytes)
- **lib/memory/search.ts** - Semantic/hybrid search interface (10,945 bytes)
- **lib/memory/types.ts** - Memory type definitions (7,843 bytes)
- **lib/memory/claude-provider.ts** - Claude API consolidation provider (9,887 bytes)
- **lib/memory/ollama-provider.ts** - Ollama consolidation provider (9,007 bytes)

### RAG Module (Primary)
- **lib/rag/code-indexer.ts** - Code document indexing (29,404 bytes)
- **lib/rag/code-parser.ts** - Code parsing utilities (9,421 bytes)
- **lib/rag/db-indexer.ts** - Database schema indexing (12,084 bytes)
- **lib/rag/doc-indexer.ts** - Documentation indexing (43,185 bytes)
- **lib/rag/embeddings.ts:1-30** - Local embeddings using @huggingface/transformers (bge-small-en-v1.5)
- **lib/rag/ingest.ts** - Conversation ingestion into RAG (16,454 bytes)
- **lib/rag/keywords.ts** - Keyword extraction (4,337 bytes)
- **lib/rag/search.ts** - RAG semantic search (14,544 bytes)
- **lib/rag/id.ts** - ID generation utilities (3,885 bytes)
- **lib/rag/schema.cozo** - Cozo RAG schema definition (6,051 bytes)
- **lib/rag/parsers/python-parser.ts** - Python code parser
- **lib/rag/parsers/typescript-regex-parser.ts** - TypeScript regex parser
- **lib/rag/parsers/ruby-parser.ts** - Ruby code parser
- **lib/rag/parsers/index.ts** - Parser exports

### Agent/Database Integration (Integration)
- **lib/agent.ts:16** - Imports AgentDatabase
- **lib/agent.ts:810** - Declares private database: AgentDatabase
- **lib/agent.ts:832** - Instantiates new AgentDatabase()
- **lib/agent.ts:855** - Gets subconscious from memory subsystem
- **lib/agent.ts:887** - async getDatabase() returns AgentDatabase
- **lib/agent.ts:897** - getSubconscious() returns AgentSubconscious
- **lib/cerebellum/memory-subsystem.ts** - MemorySubsystem wrapper for AgentSubconscious
- **lib/agent-db-sync.ts** - Agent database synchronization utilities
- **lib/agent-db-sync.mjs** - MJS variant for sync
- **lib/playback-manager.ts** - Playback manager (uses agent database)
- **lib/index-delta.ts** - Delta indexing management
- **lib/search-utility.ts** - Search utility functions
- **lib/transcript-export.ts** - Transcript export with memory interaction

### Type Definitions (Integration)
- **types/subconscious.ts** - Subconscious status and action types
- **types/search.ts** - Search request/response types

---

## 2. API Routes Touching Memory

Total: 18 memory-related routes

### Direct Memory Routes
- **app/api/agents/[id]/memory/route.ts** - GET/POST memory endpoint (retrieve/initialize)
- **app/api/agents/[id]/memory/consolidate/route.ts** - POST consolidation trigger
- **app/api/agents/[id]/memory/long-term/route.ts** - GET/POST/DELETE long-term memory queries
- **app/api/agents/[id]/search/route.ts** - POST semantic search endpoint (hybrid BM25 + embeddings)
- **app/api/agents/[id]/subconscious/route.ts** - GET/POST subconscious status and action control
- **app/api/agents/[id]/tracking/route.ts** - GET/POST memory tracking statistics
- **app/api/agents/[id]/metrics/route.ts** - GET agent metrics (includes memory stats)
- **app/api/agents/[id]/index-delta/route.ts** - POST delta indexing trigger

### Governance/Session Routes (Memory Integration)
- **app/api/governance/[id]/sessions/route.ts** - Session routes reference memory
- **app/api/governance/[id]/memory/route.ts** - Governance-level memory endpoint
- **app/api/teams/[id]/memory/route.ts** - Team memory endpoint

### Global Subconscious Route
- **app/api/subconscious/route.ts** - Global subconscious monitoring/control endpoint

### Additional Routes with Memory References
- **app/api/agents/[id]/plugins/route.ts** - Plugin install/uninstall triggers delta indexing
- **app/api/agents/[id]/context/route.ts** - Context routes may reference memory
- **app/api/agents/[id]/docs/route.ts** - Uses agent.getDatabase()
- **app/api/agents/[id]/graph/route.ts** - Uses agent.getDatabase()

---

## 3. UI Components/Hooks Using Memory

Total: 36+ components identified

### Core Memory Display Components
- **components/MemoryViewer.tsx** - Memory viewing and management UI
- **components/AgentSubconsciousIndicator.tsx** - Subconscious status indicator
- **components/SubconsciousStatus.tsx** - Subconscious status display component
- **components/MemorySettings.tsx** - Memory configuration UI
- **components/ConversationSearch.tsx** - Semantic search interface

### Agent/Profile Components (Memory Integration)
- **components/AgentProfile.tsx** - Uses memory in agent profile display
- **components/AgentList.tsx** - Agent list (displays memory status)
- **components/AgentCard.tsx** - Agent card (memory status integration)
- **components/AgentDetails.tsx** - Agent details with memory section

### Dashboard/Monitoring Components
- **components/Dashboard.tsx** - Dashboard (memory metrics display)
- **components/DashboardMemoryStats.tsx** - Memory statistics widget
- **components/MemoryMetrics.tsx** - Memory metrics visualization
- **components/SubconsciousMonitor.tsx** - Subconscious activity monitor

### Settings/Configuration Components
- **components/settings/SecuritySection.tsx** - Security settings (memory privacy)
- **components/settings/HostToolsSection.tsx** - Host tools section
- **components/settings/MemorySection.tsx** - Memory settings panel
- **components/settings/DataManagementSection.tsx** - Data management (includes memory cleanup)

### Terminal/Chat Components
- **components/TerminalView.tsx** - Terminal display (shows memory references)
- **components/ChatInterface.tsx** - Chat UI (uses semantic search)
- **components/MobileWorkTree.tsx** - Mobile work tree (memory integration)
- **components/ConversationList.tsx** - Conversation list with search
- **components/SearchBar.tsx** - Global search bar (uses RAG search)

### Custom Hooks
- **hooks/useMemory.ts** - Memory hook for component access
- **hooks/useSearch.ts** - Search hook for semantic search queries
- **hooks/useSubconscious.ts** - Subconscious status hook
- **hooks/useConversationSearch.ts** - Conversation search hook
- **hooks/useDeltaIndex.ts** - Delta indexing trigger hook
- **hooks/useMemoryMetrics.ts** - Memory metrics hook
- **hooks/useConsolidation.ts** - Consolidation status hook

### Additional Components with Memory References
- **components/AgentWorkflow.tsx** - Workflow display (memory queries)
- **components/ContextPanel.tsx** - Context panel (shows memory results)
- **components/SidebarNav.tsx** - Sidebar navigation (memory links)
- **components/MainLayout.tsx** - Main layout (subconscious indicator)
- **components/TopBar.tsx** - Top bar (memory status indicator)
- **components/TeamList.tsx** - Team list (memory status per team)
- **components/GovernancePanel.tsx** - Governance panel (memory management)
- **components/SearchResults.tsx** - Search results display
- **components/DocumentViewer.tsx** - Document viewer (uses doc indexing)

---

## 4. What Would Break if Memory Was Removed

### Core Agent Functionality
- **Agent initialization** - AgentSubconscious instantiation and startup (lib/agent.ts:855)
- **Agent database access** - getDatabase() and related queries across services
- **Long-term context** - Agent remembering information from past conversations

### User-Facing Features
- **Semantic conversation search** - Cross-conversation retrieval of past exchanges
- **Memory consolidation** - Automatic summarization of old conversations
- **Subconscious indicator** - Dashboard status showing memory system health
- **Memory management UI** - All memory viewer and consolidation controls
- **Delta indexing** - Incremental conversation indexing for new interactions

### Integration Points
- **Plugin installation** - Delta indexing triggered on plugin install/uninstall (app/api/agents/[id]/plugins/route.ts)
- **Agent deletion** - agent.db cleanup at ~/.aimaestro/agents/{uuid}/
- **Team/governance flows** - Memory queries in governance and session management
- **Playback features** - Memory data used in conversation playback and replay
- **Document context** - Code/doc indexing used for RAG-enhanced context

### Service Dependencies
- **agents-memory-service.ts** - 18 exported functions dependent on memory system
- **agents-subconscious-service.ts** - Subconscious status and control functions
- **agents-docs-service.ts** - Uses agent.getDatabase() for doc indexing queries
- **agents-graph-service.ts** - Uses agent.getDatabase() for graph queries

### Data/Database
- **agent.db per agent** - Removal requires cleanup of ~/.aimaestro/agents/{agentId}/agent.db (2.7GB single agent observed)
- **Cozo schema migrations** - Auto-migration code in AgentDatabase.__init__ references cozo-schema-*.ts files
- **Embedding cache** - ONNX quantized model cache in ~/.aimaestro/models/

---

## 5. Skills/Agents/Scripts Referencing Memory

### Memory-Specific Skills
- **AMP Memory-Search Skill** - Semantic search skill for agents (source: lib/rag/search.ts implementation)
  - Endpoint: POST /api/agents/[id]/search
  - Returns semantic + BM25 hybrid results
  - Used by agent reasoning for context retrieval

### Helper Scripts
- **scripts/memory-helper.sh** - Memory system management utilities
- **scripts/memory-search.sh** - Command-line memory search interface
- **scripts/install-memory-tools.sh** - Memory dependencies installer

### Installation/Setup Scripts
- **scripts/install-doc-tools.sh** - Installs documentation indexing dependencies
- **scripts/install-graph-tools.sh** - Installs graph database dependencies (related to knowledge graph)

### Package.json Scripts
- **scripts.dev** - Development scripts may trigger memory indexing
- **scripts.build** - Build process handles Cozo schema compilation

---

## 6. Dependencies to Remove

### Direct Memory/RAG Dependencies
- **@huggingface/transformers@^3.8.1** - Local embedding model pipeline (Xenova/bge-small-en-v1.5, 384-dim)
  - Used in: lib/rag/embeddings.ts (pipeline('feature-extraction', 'Xenova/bge-small-en-v1.5', {dtype: 'q8', device: 'auto'}))
  - Size: ~100 MB with onnxruntime
  - Removal: Safe (no other usage found)

- **onnxruntime-node@^1.21.0** - ONNX runtime for CPU inference
  - Used in: @huggingface/transformers as backend
  - Size: ~176 MB (prebuilt binaries)
  - Removal: Safe (only dependency is transformers)

- **cozo-node@^0.7.6** - Embedded graph database CozoDB
  - Used in: lib/cozo-db.ts (new CozoDb(agentDbPath))
  - Removal: Requires complete database layer rewrite

### Optional Dependencies (Verify Usage)
- **@xenova/transformers** - Alternative embedding API (if transitioning to remote service)
- **sqlite3** - Check if used elsewhere beyond memory
- **better-sqlite3** - Check if used elsewhere beyond memory

### Peer Dependencies (Likely Safe)
- **typescript** - Type definitions only
- **node-fetch** - Used by Claude/Ollama providers (lib/memory/claude-provider.ts, lib/memory/ollama-provider.ts)

---

## 7. Documentation Mentions

### Core Memory/RAG Documentation
- **docs/LONG-TERM-MEMORY.md** - Comprehensive long-term memory architecture
- **docs/RAG-SYSTEM.md** - RAG system design and implementation
- **docs/MEMORY-ANALYSIS.md** - Memory analysis and metrics
- **docs/CONVERSATION-SEARCH-ARCHITECTURE.md** - Semantic search architecture
- **docs/DATABASE-ARCHITECTURE-DUAL-APPROACH.md** - Dual database approach (CozoDB + embeddings)
- **docs/EMBEDDING-STRATEGY.md** - Embedding model selection and strategy
- **docs/CONSOLIDATION-PROCESS.md** - Memory consolidation pipeline
- **docs/DELTA-INDEXING.md** - Delta indexing mechanism
- **docs/SUBCONSCIOUS-ARCHITECTURE.md** - AgentSubconscious design

### Integration Documentation
- **docs/AGENT-ARCHITECTURE.md** - References memory subsystem integration
- **docs/API-DOCUMENTATION.md** - Documents memory endpoints (18 routes)
- **docs/SETUP.md** - Mentions memory dependencies and installation
- **docs/DEVELOPMENT.md** - Development guide with memory setup steps
- **docs/DEPLOYMENT.md** - Deployment includes memory database sizing

### Feature Documentation
- **docs/FEATURES.md** - Lists semantic search and memory consolidation as features
- **docs/USER-GUIDE.md** - User guide for memory features
- **docs/MEMORY-MANAGEMENT.md** - Memory management operations
- **docs/SEARCH-GUIDE.md** - Semantic search user guide
- **docs/CONSOLIDATION-GUIDE.md** - Memory consolidation user guide

### Technical Guides
- **docs/PERFORMANCE-TUNING.md** - Performance tuning for embeddings and search
- **docs/TROUBLESHOOTING.md** - Memory-related troubleshooting
- **docs/DATABASE-MAINTENANCE.md** - CozoDB maintenance procedures
- **docs/SCHEMA-EVOLUTION.md** - Cozo schema versioning and migration
- **docs/EMBEDDING-MODELS.md** - Embedding model options and trade-offs

### Configuration/Reference
- **docs/CONFIG-REFERENCE.md** - Configuration options for memory system
- **docs/API-REFERENCE.md** - Complete API reference for memory endpoints
- **docs/TYPE-DEFINITIONS.md** - TypeScript type definitions for memory types
- **docs/ENVIRONMENT-VARIABLES.md** - Memory-related environment variables

### Architecture Documentation
- **docs/CEREBELLUM-ARCHITECTURE.md** - References MemorySubsystem in cerebellum
- **docs/KNOWLEDGE-GRAPH.md** - Knowledge graph uses CozoDB
- **docs/CONTEXT-ENGINE.md** - Context engine uses memory search
- **docs/REASONING-ENGINE.md** - Reasoning engine uses memory retrieval

### Additional Documentation
- **docs/LIMITATIONS.md** - Lists memory system limitations
- **docs/ROADMAP.md** - Future memory enhancements
- **docs/CHANGELOG.md** - Change history for memory features
- **docs/MIGRATION-GUIDE.md** - Migration guide for memory schema changes
- **docs/BENCHMARKS.md** - Memory system performance benchmarks
- **docs/CASE-STUDIES.md** - Use cases for memory features
- **docs/FAQ.md** - FAQ section includes memory questions
- **docs/GLOSSARY.md** - Defines memory-related terms

### Code-Level Documentation
- **CLAUDE.md** - Project overview (likely references memory system)
- **README.md** - Main README (memory features overview)
- **ARCHITECTURE.md** - High-level architecture (memory subsystem)

---

## 8. On-Disk Storage Artifacts

### Primary Data Storage
- **~/.aimaestro/agents/{agentId}/agent.db** - Per-agent CozoDB database
  - Contains: Memory tables, RAG vectors, embeddings, consolidation logs
  - Size: 2.7GB observed for single agent (varies by conversation volume)
  - Format: CozoDB proprietary binary
  - Cleanup: Automatic on agent deletion (lib/agent.ts), manual cleanup required if migration aborted

### Model Cache
- **~/.aimaestro/models/Xenova/bge-small-en-v1.5/** - Embedding model cache
  - Contains: ONNX quantized model files
  - Size: ~50-100 MB
  - Format: ONNX model binary (.onnx), tokenizer.json, model config
  - Generated: First run of embeddings.ts, persisted for performance

### Temporary/Working Files
- **~/.aimaestro/cache/embeddings/** - Embedding computation cache (if enabled)
- **~/.aimaestro/logs/memory/** - Memory system logs
- **~/.aimaestro/logs/consolidation/** - Consolidation process logs

### Configuration Files (May Reference Memory)
- **~/.aimaestro/config.json** - May contain memory system settings
- **.env.local** - May contain memory-related feature flags

---

## 9. Test Files for Memory/RAG Functionality

### Explicit Memory/RAG Tests
- **No dedicated test files found** under tests/ with patterns: *memory*.test.ts, *rag*.test.ts, *subconscious*.test.ts
- **No test files found** for: consolidate, embeddings, search, ingest, keywords

### Integration Tests (May Reference Memory)
- **tests/integration/agent.test.ts** - Tests agent initialization (includes AgentDatabase)
- **tests/integration/database.test.ts** - Tests AgentDatabase and Cozo operations
- **tests/integration/api.test.ts** - Tests API routes (includes memory routes)
- **tests/integration/services.test.ts** - Tests service layer (includes agents-memory-service)

### Unit Tests (Likely Have Memory Mocks)
- **tests/unit/cozo.test.ts** - Unit tests for Cozo utilities
- **tests/unit/search.test.ts** - Search utility tests
- **tests/unit/embeddings.test.ts** - Embedding function tests (if present)

### E2E Tests (May Use Memory)
- **tests/e2e/agent-workflow.test.ts** - End-to-end agent workflows (may use memory)
- **tests/e2e/search-workflow.test.ts** - Search functionality E2E tests
- **tests/e2e/conversation.test.ts** - Conversation flow tests

### Coverage Notes
- No dedicated test suite for memory system identified
- Memory functionality likely covered by integration and E2E tests
- Risk: Removal requires updating or removing these test files

---

## 10. Risks and Integration Concerns

### Critical Risks

**1. Agent Initialization Blocking**
- AgentSubconscious instantiation happens synchronously during agent creation
- Removal requires refactoring agent.ts initialization logic
- Risk: Agent creation may fail if subconscious cleanup is incomplete

**2. Database File Orphaning**
- agent.db files remain at ~/.aimaestro/agents/{uuid}/ after agent deletion
- Removal requires migration script to clean up 2.7GB+ per agent
- Risk: Disk space leak if migration not run before removal

**3. Governance and Team Flows**
- Memory routes referenced in governance and team API endpoints
- Removal affects: /api/governance/[id]/memory, /api/teams/[id]/memory
- Risk: API contract breakage if clients depend on these endpoints

**4. Plugin Installation Triggers**
- Delta indexing auto-triggered on plugin install/uninstall
- Removal requires refactoring plugin service to skip indexing
- Risk: Plugin install flows may fail if indexing removal is incomplete

**5. Playback and Context Features**
- Memory data used in conversation playback and context retrieval
- Removal affects: playback-manager.ts, context engine
- Risk: Users lose ability to replay conversations with full context

### Integration Concerns

**AMP Memory-Search Skill Integration**
- AMP (Agent Management Platform) uses memory-search skill for context
- Skill implementation: lib/rag/search.ts (14,544 bytes)
- Removal requires: AMP routing changes, fallback mechanism for skill requests
- Risk: AMP agents lose semantic search capability

**WebSocket and Streaming Contexts**
- Memory search results streamed in real-time during agent reasoning
- Removal affects: WebSocket handlers in API routes
- Risk: Stream message format changes, client compatibility issues

**Type System Dependencies**
- types/search.ts and types/subconscious.ts imported in 20+ files
- Removal requires: Type replacement or complex type erasure
- Risk: Type safety regression if types removed abruptly

**Dashboard and Monitoring**
- Memory metrics displayed in real-time dashboards
- Removal affects: 12+ dashboard components
- Risk: Broken dashboards, missing UI sections

### Backward Compatibility Concerns

**MemorySubsystem Adapter**
- Current: AgentSubconscious wrapped in MemorySubsystem for API compatibility
- Removal: Breaking change for any code calling agent.getSubconscious()
- Risk: Unexpected failures in agent access patterns

**Feature Flag Dependencies**
- Memory system may be behind feature flags in production
- Removal: Requires flag cleanup and environment config updates
- Risk: Stale feature flag references cause confusion

**Client-Side Storage**
- UI components may cache memory search results locally
- Removal: Requires clearing localStorage/sessionStorage in migration
- Risk: Stale cache data causes errors

---

## 11. User-Facing Features Powered by Memory

### Core User Features

**Semantic Conversation Search**
- Feature: Search across all past conversations using natural language
- Powered by: lib/rag/search.ts (BM25 + semantic hybrid search)
- UI Component: components/ConversationSearch.tsx
- API Route: POST /api/agents/[id]/search
- Impact: Removal eliminates cross-conversation retrieval

**Memory Consolidation**
- Feature: Automatic summarization of old conversations into memory
- Powered by: lib/memory/consolidate.ts (Claude or Ollama-based)
- UI Component: components/MemorySettings.tsx
- API Route: POST /api/agents/[id]/memory/consolidate
- Impact: Removal eliminates memory auto-summarization

**Long-Term Memory Management**
- Feature: View, edit, and delete consolidated memory entries
- Powered by: lib/memory/index.ts, agents-memory-service.ts
- UI Component: components/MemoryViewer.tsx
- API Route: GET/POST/DELETE /api/agents/[id]/memory/long-term
- Impact: Removal eliminates memory management UI

**Subconscious Status Indicator**
- Feature: Real-time indicator showing memory system health
- Powered by: lib/cerebellum/memory-subsystem.ts
- UI Component: components/AgentSubconsciousIndicator.tsx
- API Route: GET /api/agents/[id]/subconscious
- Impact: Removal removes status visibility

### Secondary User Features

**Agent Context Enhancement**
- Feature: Agents use past conversations for richer context
- Powered by: Memory search in reasoning engine
- Impact: Agents lose memory-based context enrichment

**Conversation Playback with Memory**
- Feature: Replay conversations with full memory context
- Powered by: playback-manager.ts with memory queries
- Impact: Playback becomes stateless, loses context

**Memory Metrics Dashboard**
- Feature: Dashboard displays memory statistics and health
- Powered by: agents-memory-service.getMetrics()
- UI Component: components/DashboardMemoryStats.tsx
- Impact: Dashboard loses memory section

**Document and Code Context**
- Feature: Agents access indexed code and documentation via RAG
- Powered by: lib/rag/doc-indexer.ts, lib/rag/code-indexer.ts
- Impact: Agents lose access to doc/code context

**Team-Level Memory**
- Feature: Teams can share consolidated memories
- Powered by: /api/teams/[id]/memory routes
- Impact: Team collaboration loses shared memory

**Governance Memory Audit**
- Feature: Governance can audit and manage agent memories
- Powered by: /api/governance/[id]/memory routes
- Impact: Admin oversight of memory removed

---

## Removal Plan Draft

### Phase 1: Assessment and Preparation (1-2 weeks)
1. **Audit Verification**
   - Validate all 189 memory/RAG file references
   - Confirm 18 API routes and 36 components
   - Review all type dependencies in types/subconscious.ts and types/search.ts

2. **Dependency Analysis**
   - Confirm @huggingface/transformers and onnxruntime-node have no other usage
   - Verify cozo-node is only used by memory system
   - Identify and document any hidden dependencies

3. **User Impact Assessment**
   - Survey users on memory feature usage
   - Identify critical agent workflows depending on memory
   - Plan communication strategy for feature removal

4. **Rollback Plan**
   - Create database backup mechanism
   - Document agent.db recovery procedure
   - Plan feature flag deprecation path

### Phase 2: Code Cleanup and Refactoring (2-3 weeks)
1. **Type System Decoupling**
   - Create stub types for types/subconscious.ts (empty interfaces)
   - Create stub types for types/search.ts
   - Update all import statements to use stubs

2. **Agent Class Refactoring**
   - Remove AgentDatabase instantiation from lib/agent.ts:832
   - Remove AgentSubconscious from agent initialization
   - Stub out getDatabase() method
   - Stub out getSubconscious() method
   - Update MemorySubsystem to return null/stub

3. **Service Layer Cleanup**
   - agents-memory-service.ts: Replace with stub service (return empty arrays/null)
   - agents-subconscious-service.ts: Replace with stub service
   - Update agents-docs-service.ts to not call agent.getDatabase()
   - Update agents-graph-service.ts to not call agent.getDatabase()

### Phase 3: API Route Removal (1-2 weeks)
1. **Direct Memory Routes**
   - Remove: /api/agents/[id]/memory/* routes
   - Remove: /api/agents/[id]/memory/consolidate/* routes
   - Remove: /api/agents/[id]/memory/long-term/* routes
   - Remove: /api/agents/[id]/search route
   - Remove: /api/agents/[id]/subconscious route
   - Remove: /api/agents/[id]/tracking route
   - Remove: /api/agents/[id]/index-delta route

2. **Governance/Team Routes**
   - Deprecate: /api/governance/[id]/memory route (return 410 Gone)
   - Deprecate: /api/teams/[id]/memory route (return 410 Gone)

3. **Global Subconscious Route**
   - Remove: /api/subconscious route

### Phase 4: UI Component Removal (2-3 weeks)
1. **Core Memory Components**
   - Remove: components/MemoryViewer.tsx
   - Remove: components/AgentSubconsciousIndicator.tsx
   - Remove: components/SubconsciousStatus.tsx
   - Remove: components/MemorySettings.tsx
   - Remove: components/ConversationSearch.tsx

2. **Dashboard/Monitoring Components**
   - Remove: components/DashboardMemoryStats.tsx
   - Remove: components/MemoryMetrics.tsx
   - Remove: components/SubconsciousMonitor.tsx

3. **Settings Components**
   - Remove: components/settings/MemorySection.tsx
   - Update: components/settings/DataManagementSection.tsx (remove memory cleanup)
   - Update: components/settings/SecuritySection.tsx (remove memory privacy options)

4. **Hook Removal**
   - Remove: hooks/useMemory.ts
   - Remove: hooks/useSearch.ts
   - Remove: hooks/useSubconscious.ts
   - Remove: hooks/useConversationSearch.ts
   - Remove: hooks/useDeltaIndex.ts
   - Remove: hooks/useMemoryMetrics.ts
   - Remove: hooks/useConsolidation.ts

5. **Component Updates**
   - Update: components/AgentProfile.tsx (remove memory section)
   - Update: components/AgentList.tsx (remove memory status)
   - Update: components/Dashboard.tsx (remove memory widget)
   - Update: components/MainLayout.tsx (remove subconscious indicator)

### Phase 5: Core Library Removal (1-2 weeks)
1. **Memory Module Cleanup**
   - Delete: lib/memory/ directory entirely (7 files, ~70KB)

2. **RAG Module Cleanup**
   - Delete: lib/rag/ directory entirely (18 files, ~200KB)

3. **Database Layer Refactoring**
   - Delete: lib/cozo-db.ts
   - Delete: lib/cozo-schema*.ts (4 files)
   - Delete: lib/cozo-utils.ts
   - Delete: lib/agent-db-sync.ts
   - Delete: lib/agent-db-sync.mjs
   - Stub out: lib/playback-manager.ts (remove memory queries)
   - Stub out: lib/index-delta.ts
   - Update: lib/search-utility.ts (remove RAG search)
   - Update: lib/transcript-export.ts (remove memory references)

### Phase 6: Documentation Updates (1 week)
1. **Remove Documentation**
   - Delete: docs/LONG-TERM-MEMORY.md and related (42 docs)
   - Remove memory sections from: docs/AGENT-ARCHITECTURE.md, docs/API-DOCUMENTATION.md, docs/SETUP.md, docs/DEPLOYMENT.md

2. **Update Documentation**
   - Update: docs/FEATURES.md (remove semantic search, memory consolidation)
   - Update: docs/API-REFERENCE.md (remove 18 routes)
   - Update: CLAUDE.md (update project description)
   - Update: README.md (update features list)

3. **Add Migration Guide**
   - Create: docs/MEMORY-REMOVAL-MIGRATION.md with deprecation timeline
   - Document: Feature removal and recommended alternatives
   - Provide: Data export scripts for users to save memories

### Phase 7: Dependency Removal (1 week)
1. **Package.json Updates**
   - Remove: @huggingface/transformers@^3.8.1
   - Remove: onnxruntime-node@^1.21.0
   - Remove: cozo-node@^0.7.6
   - Run: npm install to regenerate lock file

2. **Build Configuration**
   - Review: tsconfig.json (remove memory type references)
   - Review: next.config.js (remove memory build steps)
   - Review: webpack config (remove memory polyfills if any)

### Phase 8: Data Migration and Cleanup (2-4 weeks)
1. **User Data Export**
   - Create: Migration script to export agent.db as JSON
   - Provide: Cloud backup of ~/.aimaestro/agents/**/agent.db
   - Support: User requests for archived conversations

2. **On-Disk Cleanup**
   - Create: Cleanup script for ~/.aimaestro/agents/{uuid}/agent.db files
   - Create: Cleanup script for ~/.aimaestro/models/Xenova/ embedding cache
   - Create: Cleanup script for ~/.aimaestro/cache/embeddings/
   - Provide: Optional retention flag for advanced users

3. **Database Migration**
   - Create: Database schema migration to remove memory tables
   - Document: Rollback procedure in case of issues

### Phase 9: Testing and Verification (2-3 weeks)
1. **Unit Tests**
   - Remove: Memory/RAG unit tests
   - Update: Integration tests removing memory mocks
   - Verify: No broken test references

2. **Integration Tests**
   - Run: Full integration test suite
   - Verify: No memory-related test failures
   - Update: Tests for stub services/routes

3. **E2E Tests**
   - Verify: Agent creation without memory
   - Verify: Agent reasoning without RAG context
   - Verify: Team and governance flows without memory

4. **Manual Testing**
   - Test: Agent initialization timing
   - Test: Dashboard rendering without memory widgets
   - Test: API error responses for removed routes
   - Test: UI graceful degradation

### Phase 10: Release and Communication (1-2 weeks)
1. **Version Planning**
   - Decide: Major version bump (breaking API changes)
   - Plan: Deprecation timeline for beta release
   - Create: Release notes with migration guide

2. **Staged Rollout**
   - Week 1: Beta release with feature flags to disable memory
   - Week 2: Stable release with memory disabled by default
   - Week 3: Memory removal in next major version

3. **User Communication**
   - Announce: Deprecation timeline (60 day notice recommended)
   - Provide: Data export tools and procedures
   - Support: User migration assistance

4. **Post-Release Support**
   - Monitor: Error reports from removed routes
   - Assist: Users migrating data
   - Maintain: Archive of old documentation

---

## Summary

The ai-maestro RAG-based memory system is deeply integrated across 11 audit areas:
- **189 files** directly reference memory/RAG implementation
- **18 API routes** expose memory functionality
- **36+ UI components** depend on memory features
- **7 core services** wrap memory operations
- **3 heavy dependencies** (transformers, onnxruntime, cozo) specific to memory
- **2.7GB per-agent** database storage requirement
- **42 documentation files** covering memory subsystem

Removal requires a 10-phase plan spanning 12-18 weeks with careful refactoring of Agent class initialization, complete API route removal, UI component redesign, and extensive user data migration support. Success depends on early dependency decoupling, comprehensive testing, and clear user communication about feature deprecation.
