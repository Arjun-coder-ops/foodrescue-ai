# Component index

The components installed in `components/ui/`, then the ready-made blocks you can add. Pick from this list before you write markup, then read the component's source for its props.

## When to use each component

- `accordion`: Sections people open one at a time, such as an FAQ or settings groups.
- `alert`: A message that stays in one section until its cause is fixed, such as a list that failed to load.
- `alert-dialog`: A yes or no decision before an action that cannot be undone.
- `avatar`: A person's picture or initials.
- `badge`: A short status, tag or count beside other content.
- `breadcrumb`: The path from the top of the app to the current page.
- `button`: Any action. Use `asChild` to style a link as a button.
- `calendar`: A month grid to pick a date that is always visible.
- `card`: A panel that groups one object or one metric.
- `carousel`: Several items of the same kind that people swipe or step through.
- `chart`: The chart container and tooltip that every chart variant builds on.
- `checkbox`: A choice in a form submitted later, or a row picked for a bulk action.
- `collapsible`: One block of extra detail that opens in place.
- `combobox`: One value from a long list, found by typing part of its name.
- `command`: A palette, opened with a keyboard shortcut, that runs actions and jumps to pages.
- `context-menu`: Actions on one element that open with a right-click or a long press.
- `data-table`: Records people sort, filter and page through.
- `date-picker`: A date in a form field that opens a calendar.
- `dialog`: A short task that needs the person's full attention.
- `drawer`: A sub-task on a phone that slides up from the bottom.
- `dropdown-menu`: A list of actions behind one button, such as Rename and Delete.
- `form`: Form fields with labels, validation and error messages.
- `hover-card`: A preview of a person, page or item when the pointer rests on its link.
- `input`: A single line of free text.
- `input-otp`: A one-time code split into boxes.
- `ix-onboarding-stepper`: Onboarding, setup, checkout and survey flows with a step indicator.
- `ix-segmented-control`: 2 to 5 options that change the same view in place, such as Day, Week and Month.
- `label`: The visible name of a form field.
- `menubar`: A row of menus across the top of a desktop-style app.
- `multi-select`: Several values from a list of more than 7 options in one field.
- `native-select`: One value from a list, with the browser's own select.
- `navigation-menu`: Top navigation links with panels that open below them.
- `notification`: One inbox entry the person reads later, such as a mention.
- `pagination`: Links to the pages of a long list.
- `popover`: Short content tied to one trigger, such as a picker or a two-field form.
- `progress`: How much of a task with a known length is done.
- `radio-group`: Exactly one option out of 4 or fewer, each visible at once.
- `resizable`: Panels the person can resize by dragging the divider between them.
- `scroll-area`: A region that scrolls inside a fixed height.
- `select`: Exactly one value from a fixed list of more than 7 options.
- `separator`: A line between groups of content.
- `sheet`: A panel from the side for a task done beside the list it came from.
- `sidebar`: The application shell and its primary navigation.
- `skeleton`: A placeholder shaped like the content while it loads.
- `slider`: A value picked from a range by dragging.
- `sonner`: A short message that confirms an event and goes away, such as Link copied.
- `spinner`: Work in progress with no known length.
- `switch`: A setting that turns on or off at once, with no Save button.
- `table`: Records in rows and columns that people compare.
- `tabs`: Different panels about the same object, such as Overview and Activity.
- `textarea`: Several lines of free text.
- `toast`: A short message that confirms an event and goes away, such as Link copied.
- `toggle`: One button that turns one property on or off, such as Bold.
- `toggle-group`: 2 to 5 buttons that each turn one property on or off, several at once.
- `tooltip`: The name of an icon-only control, on hover and on focus.

Also installed: `agent-chat`, `ai-agent-input`, `aicss-code-block`, `aicss-data-table`, `aicss-streaming-text`, `animated-charts`, `approval-card`, `aspect-ratio`, `avatar-group`, `button-group`, `checkbox-group`, `code-block`, `code-tabs`, `color-swatch`, `command-search`, `comparison-table`, `context-cards`, `copy-button`, `cursor`, `data-range-picker`, `diff-table`, `empty`, `empty-state`, `field`, `file-diff`, `file-input`, `filter-table`, `fine-tune-card`, `icon-button`, `image-generation`, `inline-citations`, `inline-edit`, `input-copy`, `input-group`, `insight-cards`, `item`, `ix-accordion`, `ix-blur-up-image`, `ix-collapsible-banner`, `ix-command-palette`, `ix-context-menu`, `ix-drawer`, `ix-dropdown`, `ix-expanding-search`, `ix-filter-grid`, `ix-floating-label`, `ix-hide-on-scroll`, `ix-icon-morph`, `ix-icon-stack`, `ix-icon-tile`, `ix-inline-validation`, `ix-kanban`, `ix-lightbox`, `ix-like-burst`, `ix-live-activity`, `ix-load-more`, `ix-loading-button`, `ix-logo-marquee`, `ix-modal`, `ix-new-items-pill`, `ix-otp-input`, `ix-pagination`, `ix-password-strength`, `ix-poll-results`, `ix-popover`, `ix-presence-avatars`, `ix-progress-bar`, `ix-reading-progress`, `ix-reorder-list`, `ix-scroll-spy`, `ix-show-more`, `ix-signature-pad`, `ix-signature-pad-controls`, `ix-signature-pad-ink`, `ix-skeleton-swap`, `ix-slider-detents`, `ix-snap-carousel`, `ix-sortable-table`, `ix-sticky-header`, `ix-streaming-text`, `ix-swipe-deck`, `ix-tabs`, `ix-tag-input`, `ix-task-steps`, `ix-text-reveal`, `ix-tooltip-group`, `ix-tree-view`, `ix-typing-indicator`, `ix-value-flash`, `ix-wizard-steps`, `kbd`, `loading-state`, `mega-menu`, `number-input`, `orbs`, `password-input`, `phone-input`, `rating`, `recommendation-card`, `records-table`, `search-input`, `section-header`, `sidebar-nav`, `stat-card`, `status-indicator`, `steps`, `streaming-code`, `streaming-text`, `tabs-subtle`, `tag-input`, `task-list`, `task-rows`, `text-response`, `thinking-indicator`, `thinking-reasoning`, `thinking-state`, `thinking-steps`, `thinking-trace`, `time-picker`, `timeline`, `toaster`, `tool-chips`, `typography`, `use-toast`, `web-search`, `chart-*` (71 variants).

## Pick between similar components

- `select` or `combobox`: Select for a fixed list the person scans. Combobox when they type to find the value, the list is longer than the screen, or it comes from a server search.
- `select` or `radio-group`: Radio group for 4 or fewer options, all visible. Select for more than 7.
- `select` or `multi-select`: Multi-select when the person can pick more than one value.
- `select` or `dropdown-menu`: Select sets a form value. Dropdown menu runs actions, such as Rename or Delete.
- `combobox` or `command`: Combobox sets one field value. Command runs actions or jumps to pages.
- `dialog` or `sheet`: Dialog for a short task that needs full attention. Sheet when the person must still see the list behind it.
- `dialog` or `popover`: Popover for short content tied to one trigger, such as a picker. Dialog for a task that needs full attention.
- `dialog` or `alert-dialog`: Alert dialog only for a yes or no decision on an action that cannot be undone. Dialog when the person fills in fields.
- `sheet` or `drawer`: Drawer on a phone, from the bottom. Sheet on tablet width or wider, from the side.
- `popover` or `tooltip`: Tooltip for a short text label with no link, button or field. Popover when the content has one.
- `tooltip` or `hover-card`: Tooltip for a one-line label. Hover card for a longer preview of a person, page or item.
- `tabs` or `ix-segmented-control`: Tabs when each option shows a different panel. Segmented control when every option changes the same content in place.
- `tabs` or `accordion`: Tabs for views of one object. Accordion for a long list of sections opened one at a time.
- `accordion` or `collapsible`: Collapsible for one section. Accordion for three or more sections of the same kind.
- `toast` or `alert`: Toast confirms an event and goes away. Alert stays in its section until the cause is fixed.
- `toast` or `alert-dialog`: Toast with Undo when the action can be undone. Alert dialog before an action that cannot.
- `toast` or `notification`: Toast when the person must see it now. Notification when it waits in an inbox.
- `checkbox` or `switch`: Switch applies at once, with no Save button. Checkbox is part of a form submitted later.
- `ix-segmented-control` or `toggle-group`: Segmented control keeps exactly one option on. Toggle group lets several be on at once, such as Bold and Italic.
- `dropdown-menu` or `context-menu`: Context menu opens on right-click on one element. Never make it the only way to an action: keep a dropdown menu on a visible button.

## Ready-made blocks

Product pieces built from the components above, such as a login form or a settings page. Check `components/blocks/` first, because the block may already be installed. Add one with `npx shadcn@latest add -y -o https://better-design.com/registry/blocks/<name>.json`. A block needs the Radix flavor of the components, so add one only when `components/ui/` holds that flavor.

- Analytics: `metrics-dashboard`, `kpi-drilldown`, `metric-explorer`, `revenue-explorer`, `mrr-waterfall`, `cohort-retention`, `usage-forecast`, `journey-flow`, `uptime-status`, `pivot-builder`, `choropleth-explorer`, `connected-scatter`, `horizon-chart`, `account-health`
- Finance: `market-terminal`, `budget-variance`
- Line charts: `small-multiples`, `line-replay`
- App shell: `sidebar`, `selection-toolbar`, `search-results`
- AI: `ai-chat`, `ai-composer`, `ai-answer`, `model-picker`, `model-arena`, `prompt-studio`, `document-extract`, `agent-memory`, `ai-side-panel`, `ai-inline-edit`, `research-run`, `ai-insight-card`, `catch-up`, `ai-feature-launch`, `ai-search-bar`, `ai-setup-wizard`, `call-insights`, `lead-scoring`
- Agents: `agent-run`, `agent-tasks`, `agent-approvals`, `agent-routines`, `agent-orchestrator`, `mcp-servers`, `knowledge-base`, `eval-suite`, `agent-builder`, `agent-gallery`
- Auth: `login`, `onboarding-illustration`, `multi-step-form`, `two-factor-setup`, `magic-link`
- Settings: `settings-page`, `settings-command`, `security-settings`, `billing-overview`, `usage-billing`, `cancel-flow`, `onboarding-survey`, `spend-alert`
- People: `team-members`, `invite-people`, `team-directory`, `roles-permissions`, `profile-page`
- Developer: `api-keys`, `webhooks`, `integrations`, `env-variables`, `domain-verify`, `webhook-tester`
- Pricing: `pricing-calculator`, `usage-pricing`, `cart-drawer`, `checkout-summary`, `checkout-live`, `seat-manager`, `credit-topup`
- Commerce: `invoice-studio`, `wallet-card`, `delivery-tracker`, `product-listing`, `product-detail`, `seat-map`
- Support: `activity-feed`, `inbox-triage`, `support-conversation`, `support-widget`, `help-center`, `feature-voting`
- Media: `media-player`
- Projects: `release-readiness`, `goal-tracker`, `availability-picker`, `project-board`, `week-calendar`, `kanban-board`, `gantt-timeline`, `smart-scheduler`, `task-breakdown`, `feedback-board`
- Showpieces: `activity-terrain`, `revenue-globe`, `customer-galaxy`, `semantic-zoom`, `layout-morph`, `exploded-view`
