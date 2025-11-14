# Design Guidelines: Real-Time Chat & Voice Calling Application

## Design Approach

**Selected Framework:** Material Design 3 with inspiration from Discord and Slack's communication patterns

**Rationale:** This is a utility-focused application where clarity, efficiency, and real-time feedback are paramount. Material Design provides strong component patterns for interactive elements while Discord/Slack offer proven patterns for chat interfaces.

**Core Principles:**
- Visual hierarchy that prioritizes active conversations and call states
- Immediate visual feedback for all voice call actions
- Clear information density without clutter
- Accessible controls that work in high-stress situations (active calls)

---

## Typography System

**Font Families:**
- Primary: Inter (400, 500, 600) via Google Fonts
- Monospace: JetBrains Mono (for timestamps, message metadata)

**Type Scale:**
- Page titles: text-2xl font-semibold
- Section headers: text-lg font-semibold
- Chat messages: text-base font-normal
- User names: text-sm font-medium
- Timestamps/metadata: text-xs font-normal
- Button labels: text-sm font-medium
- Call status indicators: text-lg font-semibold

---

## Layout System

**Spacing Primitives:** Use Tailwind units of 2, 4, 6, and 8 consistently
- Component padding: p-4, p-6
- Element margins: m-2, m-4
- Section gaps: gap-4, gap-6
- Icon sizes: w-6 h-6 for standard, w-8 h-8 for prominent actions

**Application Structure:**
Three-column layout for desktop (grid-cols-12):
- Left sidebar (col-span-3): Conversations list, user profile, settings access
- Main area (col-span-6): Active chat thread or call interface
- Right sidebar (col-span-3): Participant list, call details, shared media

Mobile: Stack to single column with bottom navigation tabs

**Container Widths:**
- Sidebar lists: Full width within column
- Chat messages: max-w-2xl with natural text wrapping
- Call control panel: Fixed centered layout

---

## Component Library

### Navigation & Structure

**Left Sidebar:**
- User profile card at top (avatar, name, status dropdown) with p-4 padding
- Search bar for conversations (h-10, rounded-lg)
- Scrollable conversation list with hover states
- Each conversation item: Flex layout with avatar (w-12 h-12), user info, unread badge, timestamp
- Settings/preferences icon button at bottom

**Right Sidebar:**
- Tabbed interface for "Participants" and "Details"
- Participant cards with avatar, name, online status indicator (small dot with pulse animation)
- Media gallery grid (grid-cols-3 with gap-2)

### Chat Interface

**Message Container:**
- Each message: Flex with avatar on left, content on right
- Own messages: Reverse flex-row-reverse, different visual treatment
- Message bubbles: rounded-2xl with p-3 padding
- Grouped messages (same sender): Hide repeated avatars, reduce spacing to gap-1

**Message Input:**
- Fixed bottom position with p-4 padding
- Text input: h-12 rounded-full, grows to textarea on Enter
- Icon buttons for: attachments, emoji, voice message (w-10 h-10 each)
- Send button: Primary action, disabled state when empty

**Timestamp Display:**
- Inline with messages for context
- Sticky date separators when scrolling (text-xs, centered with divider lines)

### Voice Call Interface

**Call Control Panel:**
- Replaces chat interface when call is active
- Centered layout with participants displayed in grid (grid-cols-2 for 2-4 people, grid-cols-3 for 5+)
- Each participant card: Avatar (w-24 h-24), name below, audio indicator animation

**Control Bar (Fixed Bottom):**
- Horizontal flex layout with gap-4
- All controls: w-14 h-14 circular buttons
- Primary controls (left to right):
  - Mute/Unmute microphone (with clear icon state change)
  - Video toggle (if applicable)
  - Screen share
  - Settings/device selection
  - End call (destructive action, visually distinct with red treatment)

**Call State Indicators:**
- Top banner showing call duration (text-lg font-medium, centered)
- Connection quality indicator (small icon with green/yellow/red states)
- "Connecting..." / "Ringing..." states with subtle pulse animation

**Button Specifications:**
- Active state: Filled background
- Inactive state: Transparent with border
- Muted state: Different icon + visual indicator
- Hover: Slight scale transform (scale-105)
- All transitions: transition-all duration-200

### Status & Notifications

**User Status Indicators:**
- Small colored dots (w-3 h-3) overlaying avatar bottom-right
- States: Online (green pulse), Away (yellow), Busy (red), Offline (gray)

**Notification Badges:**
- Unread count: Small circle (min-w-5 h-5) with number
- New message indicator: Subtle dot for presence
- Position: Top-right of conversation items and sidebar icon

**Toast Notifications:**
- Fixed top-right position
- Slide-in animation from right
- Auto-dismiss after 4 seconds
- Types: Success (call started), Error (connection failed), Info (user joined)

### Data Display

**Conversation List Item:**
- Avatar + name + last message preview (text-sm, truncate after 1 line)
- Timestamp on right (text-xs)
- Unread badge if applicable
- Hover: Subtle background change

**Active Call Participants:**
- Grid layout adjusts based on participant count
- Speaking indicator: Animated border pulse
- Name labels below avatars
- Muted icon overlay when mic is off

---

## Animations

**Critical Interactions Only:**
- Call button press: Brief scale feedback (scale-95 for 100ms)
- Speaking indicator: Gentle border pulse (pulse animation)
- Connection status: Subtle fade transitions
- Message arrival: Gentle slide-up animation
- Toast notifications: Slide-in from right

**No Animations For:**
- Scrolling chat
- Typing indicators (static)
- Hover states (instant transitions only)

---

## Images & Media

**No Hero Image:** This is an application interface, not a marketing page

**Required Images:**
- User avatars throughout (w-12 h-12 for list items, w-24 h-24 for call participants)
- Default avatar placeholders with user initials when no photo provided
- Shared media thumbnails in right sidebar gallery
- Call background: Subtle gradient or solid treatment, never a photo

**Avatar Specifications:**
- Circular (rounded-full)
- Status indicator overlays bottom-right corner
- Consistent sizing within context (sidebar list vs call interface)

---

## Accessibility Implementation

**Call Controls:**
- Large touch targets (minimum w-14 h-14)
- High contrast between active/inactive states
- Clear labels with aria-labels
- Keyboard shortcuts for all primary actions (Space for mute, Esc for end call)
- Focus indicators with 2px visible outline

**Visual Feedback:**
- Muted state shows crossed-out mic icon + text label
- Connection issues display prominent banner
- All state changes have clear visual representation

**Text Contrast:**
- All text maintains WCAG AA standards minimum
- Message timestamps: Sufficient contrast against backgrounds
- Button labels: High contrast in all states

---

## Responsive Behavior

**Desktop (1024px+):** Three-column layout as described
**Tablet (768-1023px):** Two columns - combine left sidebar with main area via drawer, keep right sidebar
**Mobile (<768px):** Single column, bottom tab navigation (Chats, Calls, Contacts, Settings), full-screen call interface