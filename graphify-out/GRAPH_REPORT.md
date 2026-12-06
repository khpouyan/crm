# Graph Report - crm  (2026-12-07)

## Corpus Check
- 319 files · ~204,381 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 31 file(s) not represented in the graph (top: .woff2 20, (none) 8, .ico 1)

## Summary
- 2209 nodes · 8533 edges · 97 communities (88 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 26 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e9c5e526`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- payouts-debts-client.tsx
- Input
- prisma.ts
- services-client-view.tsx
- templates/actions.ts
- Button
- Skeleton
- clients/page.tsx
- jalali.ts
- clients-list-client.tsx
- working-hours-client.tsx
- normalizePersianDigits
- SystemCategoryDetailClient.tsx
- next
- persian-date.ts
- sms/types.ts
- inventory-stock-in-client.tsx
- normalizeIranPhone
- permissions.ts
- invoice-wizard-container.tsx
- package.json
- sidebar.tsx
- Badge
- SmsAdminDashboard.tsx
- AdminSidebar.tsx
- dropdown-menu.tsx
- calendar-client.tsx
- dependencies
- inventory/actions.ts
- hasPermission
- clinic-dashboard/(auth)/login/page.tsx
- ClinicProfile
- logout-button.tsx
- react
- persian-provinces.ts
- drawer.tsx
- calendar.tsx
- utils.ts
- components.json
- date-picker.tsx
- toast.tsx
- clinic-dashboard/(dashboard)/layout.tsx
- staff-schedule/actions.ts
- getCurrentClinicContext
- font-settings-section.tsx
- time-picker.tsx
- ResponsiveTimePickerContent
- financial-settings-client.tsx
- clients/actions.ts
- hitbox.tsx
- app/layout.tsx
- spaces/actions.ts
- Clinic CRM & SaaS Platform Architect
- Components Catalog
- staff-schedule-client.tsx
- price-input.tsx
- compilerOptions
- theme-presets-section.tsx
- staff-schedule/page.tsx
- working-hours/page.tsx
- client-combobox.tsx
- AdminSidebar
- dot-field.tsx
- combobox.tsx
- accounting/actions.ts
- spaces/page.tsx
- postgres
- SystemMessagesOverviewClient
- Kavenegar REST API Integration
- SidebarContextProps
- dialog.tsx
- completeness-step1-section.tsx
- ClinicSidebar.tsx
- next-themes
- iranian-bank.ts
- use-media-query.ts
- ClinicsManagementList.tsx
- SmsBalanceOverview.tsx
- float.tsx
- messages/actions.ts
- services/actions.ts
- allowBuilds
- sendOTPWithKavenegar Function
- seed.ts
- scripts
- use-controllable-state.ts
- eslint.config.mjs
- clinics-data.tsx
- reset-user-password.ts
- set-super-admin-password.ts
- postcss.config.mjs
- Next.js Template
- Next.js Agent Rules

## God Nodes (most connected - your core abstractions)
1. `Button()` - 183 edges
2. `getCurrentClinicContext()` - 170 edges
3. `react` - 133 edges
4. `next` - 123 edges
5. `lucide-react` - 115 edges
6. `normalizePersianDigits()` - 109 edges
7. `hasPermission()` - 107 edges
8. `Badge()` - 104 edges
9. `Input()` - 96 edges
10. `Card()` - 95 edges

## Surprising Connections (you probably didn't know these)
- `C. Emergency Password Reset Script & Login Troubleshooting (`scripts/reset-user-password.ts`)` --references--> `loginWithPasswordAction()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → app/clinic-dashboard/(auth)/login/clinic-auth.ts
- `A. UI Theme, Font & Size Reverting on Navigation or Page Refresh` --references--> `applyFontPreferences()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/clinic-dashboard/panel-settings/font-settings-section.tsx
- `A. UI Theme, Font & Size Reverting on Navigation or Page Refresh` --references--> `applyShadcnThemePreset()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/clinic-dashboard/panel-settings/theme-presets-section.tsx
- `A. UI Theme, Font & Size Reverting on Navigation or Page Refresh` --references--> `UserAppearanceSync()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/clinic-dashboard/user-appearance-sync.tsx
- `Core Tech Stack, Auth & PersianLab UI Conventions` --references--> `CitySelector()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/ui/city-selector.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Kavenegar OTP Integration** — docs_kavenegar_otp_sendotpwithkavenegar, docs_kavenegar_otp_tokavenegarreceptor, docs_kavenegar_otp_kavenegar_api_key, docs_kavenegar_otp_kavenegar_verify_template, docs_kavenegar_otp_verify_lookup_endpoint [EXTRACTED 1.00]

## Communities (97 total, 9 thin omitted)

### Community 0 - "payouts-debts-client.tsx"
Cohesion: 0.10
Nodes (63): AccountingStatCard(), CollapsibleFilterPanel(), CollapsibleFilterPanelProps, formatJalaliShort(), formatTimeShort(), formatToman(), getLastWeekRange(), getTodayDate() (+55 more)

### Community 1 - "Input"
Cohesion: 0.07
Nodes (60): CreateClinicDialog(), EMPTY_LOCATION, FA_DIGITS, getSpaceTypeLabel(), KANBAN_COLUMNS, KanbanColumnConfig, SpacesKanbanClient(), handleMoveToColumn() (+52 more)

### Community 2 - "prisma.ts"
Cohesion: 0.05
Nodes (42): ClaimsPage(), metadata, CommissionPage(), metadata, DebtsPage(), metadata, metadata, PayoutsPage() (+34 more)

### Community 3 - "services-client-view.tsx"
Cohesion: 0.07
Nodes (41): ServiceAttributeItem, getStaffsPageData(), toggleStaffActive(), metadata, StaffsPage(), ServicesClientView(), ServicesClientViewProps, ServiceWithDetails (+33 more)

### Community 4 - "templates/actions.ts"
Cohesion: 0.16
Nodes (30): CategoryTemplatesPage(), deleteTemplateAction(), normalizeApprovalStatusFromKavenegar(), pickBestTemplateMessage(), requireSuperAdmin(), saveAndSendTemplateToKavenegarAction(), syncTemplatesFromKavenegarAction(), AdminSmsTemplatesPage() (+22 more)

### Community 5 - "Button"
Cohesion: 0.11
Nodes (23): loginSuperAdminAction(), AdminLoginPage(), handleSubmit(), Page(), scenarios, ClinicInfoTab(), resolveLocationValue(), ClinicPlansTab() (+15 more)

### Community 6 - "Skeleton"
Cohesion: 0.06
Nodes (34): ClaimsLoading(), CommissionLoading(), DebtsLoading(), PayoutsLoading(), ReceivablesLoading(), AccountingServicesLoading(), AccountingSettingsLoading(), AccountingWalletLoading() (+26 more)

### Community 7 - "clients/page.tsx"
Cohesion: 0.11
Nodes (25): GET(), ClientsPage(), CompletenessConfig, metadata, InventoryLowStockPage(), metadata, InventoryProductsPage(), metadata (+17 more)

### Community 8 - "jalali.ts"
Cohesion: 0.07
Nodes (54): CalendarPage(), getJalaliMonthDaysCount(), metadata, parseJalaliDateParam(), utcDateToJalaliStr(), applyBulkMonthWorkingHoursAction(), BulkApplyMonthWorkingHoursInput, canManageWorkingHours() (+46 more)

### Community 9 - "clients-list-client.tsx"
Cohesion: 0.07
Nodes (35): CLIENT_TAGS, ClientAdditionalInfoClientProps, EDUCATION_OPTIONS, GENDER_OPTIONS, INSURANCE_OPTIONS, MARITAL_OPTIONS, ClientDetailPrintClient(), ClientDetailPrintClientProps (+27 more)

### Community 10 - "working-hours-client.tsx"
Cohesion: 0.17
Nodes (17): createShiftByCategory(), FA_DIGITS, formatCompactShiftRange(), formatSingleClockCompact(), getJalaliMonthDaysCount(), getShiftModelLabel(), getShiftModelMeta(), SHIFT_MODEL_OPTIONS (+9 more)

### Community 11 - "normalizePersianDigits"
Cohesion: 0.08
Nodes (30): handleSendOtp(), handleVerifyOtp(), handleSubmitInfo(), normalizeIranPhoneLocal(), quickCreateClientAction(), evaluateClientCompleteness(), handleDateChange(), handleSubmitAppointment() (+22 more)

### Community 12 - "SystemCategoryDetailClient.tsx"
Cohesion: 0.14
Nodes (30): CATEGORY_SETTING_MAP, createCareSmsTemplateAction(), createClinicCustomSystemMessageAction(), deleteCareSmsTemplateAction(), deleteClinicCustomSystemMessageAction(), setActiveClinicSystemMessageAction(), toggleCareSmsTemplateAction(), ClinicSystemCategoryDetailPage() (+22 more)

### Community 13 - "next"
Cohesion: 0.10
Nodes (10): ALLOWED_MIME_TYPES, POST(), ClientAttachmentsPage(), metadata, ClientProfileLayout(), ClientProfileShell(), ClientProfileShellProps, ADMIN_SESSION_COOKIE_NAME (+2 more)

### Community 14 - "persian-date.ts"
Cohesion: 0.05
Nodes (58): Calendar(), addMonths(), addYears(), calendarLib(), calendarLocale(), clampDate(), DateLocale, DateOptions (+50 more)

### Community 15 - "sms/types.ts"
Cohesion: 0.09
Nodes (40): assignTemplateToCategoryAction(), deleteSmsCategoryAction(), requireSuperAdmin(), unassignTemplateFromCategoryAction(), upsertSmsCategoryAction(), VALID_SLOTS, CategoryTemplatesPageProps, dynamic (+32 more)

### Community 16 - "inventory-stock-in-client.tsx"
Cohesion: 0.12
Nodes (35): ClientReferralsPage(), metadata, InventoryServiceUsagePage(), metadata, InventorySuppliersPage(), metadata, InventoryFilterBar(), InventoryFilterValues (+27 more)

### Community 17 - "normalizeIranPhone"
Cohesion: 0.12
Nodes (32): completeClinicRegistrationAction(), dispatchOtpCode(), inspectClinicMembership(), loginWithPasswordAction(), sendOtpAction(), sendRegistrationOtpAction(), verifyOtpAction(), upsertBeneficiaryAction() (+24 more)

### Community 18 - "permissions.ts"
Cohesion: 0.14
Nodes (20): AccountingServicesPage(), metadata, ClientDetailReportPage(), metadata, EditClientInvoicePage(), metadata, parseAttributes(), metadata (+12 more)

### Community 19 - "invoice-wizard-container.tsx"
Cohesion: 0.10
Nodes (37): CircularStepper(), CircularStepperProps, STEPS, formatDateToHHMM(), getCurrentTimeHHMM(), InitialInvoiceEditData, InvoiceWizardContainer(), handleFinalSave() (+29 more)

### Community 20 - "package.json"
Cohesion: 0.06
Nodes (42): motion@^14.9.0, xlsx@^0.18.5, devDependencies, eslint-plugin-import@2.32.0, eslint-plugin-jsx-a11y@6.10.2, eslint-plugin-react@7.37.5, prettier@^3.8.3, prettier-plugin-tailwindcss@^0.8.0 (+34 more)

### Community 21 - "sidebar.tsx"
Cohesion: 0.12
Nodes (16): Sheet(), SheetContent(), SheetDescription(), SheetDirContext, SheetHeader(), SheetOverlay(), SheetPortal(), SheetSide (+8 more)

### Community 22 - "Badge"
Cohesion: 0.21
Nodes (14): TemplateDeleteScope, FALLBACK_LABELS, renderStatusBadge(), SmsTemplatesList(), SmsTemplatesListProps, TemplateFormCard(), handleInsertCategoryButton(), insertAtCursor() (+6 more)

### Community 23 - "SmsAdminDashboard.tsx"
Cohesion: 0.12
Nodes (26): createSmsPackageAction(), deleteAdminSmsTemplateAction(), deleteSmsWebhookAction(), requireSuperAdmin(), saveAdminSmsSettingsAction(), upsertAdminSmsTemplateAction(), upsertSmsWebhookAction(), SmsAdminDashboard() (+18 more)

### Community 24 - "AdminSidebar.tsx"
Cohesion: 0.30
Nodes (14): adminSidebarData, AdminSidebarProps, NavDashboard(), NavMain(), TeamSwitcher(), NavCollapsibleGroupRow(), Collapsible(), CollapsibleContent() (+6 more)

### Community 25 - "dropdown-menu.tsx"
Cohesion: 0.15
Nodes (17): NavUser(), ClientInvoiceCards(), handleDeleteInvoice(), NavFooterUser(), ExportDataMenu(), ExportDataMenuProps, Avatar(), AvatarFallback() (+9 more)

### Community 26 - "calendar-client.tsx"
Cohesion: 0.15
Nodes (18): CalendarClient(), handleDeleteAppt(), handleLoadAutoSlots(), handleStatusChange(), openActionDialog(), openInlineWizard(), openModalWizard(), prepareCreateForm() (+10 more)

### Community 27 - "dependencies"
Cohesion: 0.07
Nodes (28): dependencies, @base-ui/react@^1.8.0, bcryptjs@^3.0.3, date-fns@^4.4.0, date-fns-jalali@4.4.0-0, @daypicker/persian@^10.0.2, input-otp@^1.5.0, lucide-react@^1.42.0 (+20 more)

### Community 28 - "inventory/actions.ts"
Cohesion: 0.21
Nodes (15): deleteClinicProductAction(), deleteProductBatchAction(), deleteStockOutAction(), requireInventoryWriteContext(), stockInBatchAction(), stockOutProductAction(), updateProductBatchAction(), updateStockOutAction() (+7 more)

### Community 29 - "hasPermission"
Cohesion: 0.11
Nodes (32): AccountingLayout(), deleteAppointmentAction(), getAvailableAppointmentSlotsAction(), QuickCreateClientInput, updateAppointmentStatusAction(), upsertAppointmentAction(), UpsertAppointmentInput, UpsertAppointmentResult (+24 more)

### Community 30 - "clinic-dashboard/(auth)/login/page.tsx"
Cohesion: 0.12
Nodes (28): setInitialPasswordAction(), LoginPage(), handlePasswordLogin(), handleResendOtp(), handleSetPassword(), RegisterFormContent(), handleResendOtp(), handleVerifyAndCreate() (+20 more)

### Community 31 - "ClinicProfile"
Cohesion: 0.07
Nodes (44): createClinicByAdminAction(), generateNextClinicId(), getClinicConfigObject(), requireSuperAdmin(), saveClinicInfoAction(), saveClinicModulesAction(), saveClinicPlanAction(), dynamic (+36 more)

### Community 32 - "logout-button.tsx"
Cohesion: 0.40
Nodes (5): logoutAction(), LogoutButton(), handleLogout(), LogoutButtonProps, destroySession()

### Community 33 - "react"
Cohesion: 0.11
Nodes (52): DashboardPage(), ModuleItem, PlanItem, ClinicDashboardPage(), dynamic, createBulkSmsCampaignAction(), ClinicModulesTab(), CityCoverage (+44 more)

### Community 34 - "persian-provinces.ts"
Cohesion: 0.32
Nodes (5): CitySelectorContextValue, CitySelectorValue, PersianCity, PersianProvince, persianProvinces

### Community 35 - "drawer.tsx"
Cohesion: 0.12
Nodes (15): directionMap, Drawer(), DrawerBackdrop(), DrawerBar(), DrawerDirContext, DrawerPopup(), DrawerPopupVariantContext, DrawerPosition (+7 more)

### Community 36 - "calendar.tsx"
Cohesion: 0.17
Nodes (16): NicknameTooltipButton(), CalendarDayButton(), CalendarDayButtonProps, CalendarDropdownOption, CalendarDropdownProps, CalendarProps, DEFAULT_MONTH_FALLBACK, GregorianDayPickerProps (+8 more)

### Community 37 - "utils.ts"
Cohesion: 0.08
Nodes (14): SegmentedControl(), SegmentedControlProps, SegmentedOption, IndicatorRect, indicatorStylesByVariant, staticActiveStylesByVariant, TabsContext, TabsContextValue (+6 more)

### Community 38 - "components.json"
Cohesion: 0.08
Nodes (23): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+15 more)

### Community 39 - "date-picker.tsx"
Cohesion: 0.16
Nodes (16): DatePickerCalendarProps, DatePickerConfirmMode, DatePickerDefaultValue, DatePickerPresentation, DatePickerProps, DateTimePicker(), DateTimePickerProps, DateTimePickerValue (+8 more)

### Community 40 - "toast.tsx"
Cohesion: 0.12
Nodes (21): AnchoredToastBody(), anchoredToastManager, AnchoredToastProvider(), AnchoredToastProviderProps, AnchoredToasts(), getSwipeDirection(), ManagedToast, PhysicalToastPosition (+13 more)

### Community 41 - "clinic-dashboard/(dashboard)/layout.tsx"
Cohesion: 0.36
Nodes (8): AdminLayout(), dynamic, ClinicLayout(), SidebarInset(), SidebarProvider(), SidebarTrigger(), getCurrentSuperAdmin(), getClinicEnabledModuleKeys()

### Community 42 - "staff-schedule/actions.ts"
Cohesion: 0.16
Nodes (23): canEditTargetStaff(), ClinicShiftWindow, ClinicWorkingDayPolicy, deleteStaffScheduleAction(), GenerateBulkStaffScheduleInput, generateBulkStaffSchedulesAction(), getJalaliMonthDaysCount(), isClinicScheduleAdmin() (+15 more)

### Community 43 - "getCurrentClinicContext"
Cohesion: 0.11
Nodes (26): ClientAdditionalInfoPage(), metadata, ClientWalletPage(), metadata, getDashboardData(), ClinicPackageData, DashboardStats, getClinicModulesAction() (+18 more)

### Community 44 - "font-settings-section.tsx"
Cohesion: 0.30
Nodes (12): applyFontPreferences(), FONT_SIZE_OPTIONS, FontOption, FontSettingsSection(), handleFontChange(), handleSizeChange(), FontSizeOption, getUserFontSizeStorageKey() (+4 more)

### Community 45 - "time-picker.tsx"
Cohesion: 0.15
Nodes (19): clamp(), DEFAULT_VALUE, formatTimePickerValue(), from12Hour(), label(), pad(), periodOptions(), ResponsiveTimePickerContentProps (+11 more)

### Community 46 - "ResponsiveTimePickerContent"
Cohesion: 0.18
Nodes (12): DrawerFooter(), DrawerMenuTrigger(), DrawerPanel(), DrawerTitle(), DrawerTrigger(), Popover(), PopoverContent(), PopoverDirContext (+4 more)

### Community 47 - "financial-settings-client.tsx"
Cohesion: 0.09
Nodes (30): createAccountingDescriptionAction(), deleteAccountingDescriptionAction(), deleteBeneficiaryAction(), saveTaxSettingsAction(), Core Tech Stack, Auth & PersianLab UI Conventions, AccountingSettingsClient(), handleAddDesc(), handleSaveTax() (+22 more)

### Community 48 - "clients/actions.ts"
Cohesion: 0.08
Nodes (28): addClientAttachmentAction(), CreateClientInput, createWalletTransactionAction(), deleteClientAction(), deleteClientAttachmentAction(), deleteFullInvoiceAction(), InvoiceInstallmentItemInput, InvoicePaymentItemInput (+20 more)

### Community 49 - "hitbox.tsx"
Cohesion: 0.19
Nodes (11): ComboboxChip(), DynamicSize, Hitbox(), HitboxProps, hitboxVariants, Size, sizes, RadioGroup() (+3 more)

### Community 50 - "app/layout.tsx"
Cohesion: 0.17
Nodes (12): RootLayout(), isTypingTarget(), ThemeHotkey(), onKeyDown(), ThemeProvider(), ToastProvider(), fontVariables, Geist (+4 more)

### Community 51 - "spaces/actions.ts"
Cohesion: 0.25
Nodes (10): canManageSpaces(), deleteClinicSpaceAction(), moveClinicSpaceTypeAction(), toggleClinicSpaceRuleAction(), upsertClinicSpaceAction(), UpsertClinicSpaceInput, VALID_SPACE_TYPES, handleDeleteSpace() (+2 more)

### Community 52 - "Clinic CRM & SaaS Platform Architect"
Cohesion: 0.20
Nodes (9): A. UI Theme, Font & Size Reverting on Navigation or Page Refresh, B. Git Push Rejection After Local Reset / History Divergence, C. Emergency Password Reset Script & Login Troubleshooting (`scripts/reset-user-password.ts`), Clinic CRM & SaaS Platform Architect, Core Domain Business Rules, D. Appointment Booking SMS Testing Workflow, Directory, Sidebar & Loading Architecture, Operational Troubleshooting & CLI Workflows (+1 more)

### Community 53 - "Components Catalog"
Cohesion: 0.20
Nodes (9): Components Catalog, Core Guides, Feedback, Display, Media, Chat & Misc, Form & Input, Layout & Navigation, Overlays & Dialogs, PersianLabs UI, Registry & Installation (+1 more)

### Community 54 - "staff-schedule-client.tsx"
Cohesion: 0.11
Nodes (16): FA_DIGITS, formatJalaliKey(), getCurrentJalaliYearMonth(), getHolidayTitleForDate(), getJalaliMonthDaysCount(), HOUR_OPTIONS, JALALI_MONTHS, MINUTE_OPTIONS (+8 more)

### Community 55 - "price-input.tsx"
Cohesion: 0.33
Nodes (9): clamp(), countDigits(), extendDeletionToDigit(), formatValue(), offsetAfterDigitCount(), PriceInput(), handleBlur(), handleChange() (+1 more)

### Community 56 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 57 - "theme-presets-section.tsx"
Cohesion: 0.46
Nodes (7): applyShadcnThemePreset(), getUserPresetStorageKey(), SHADCN_THEME_PRESETS, ShadcnThemePreset, ThemePresetsSection(), handleModeSelect(), handleSelectPreset()

### Community 58 - "staff-schedule/page.tsx"
Cohesion: 0.33
Nodes (6): gregorianUtcToJalaliKey(), metadata, StaffScheduleSettingsPage(), ClinicSpaceOption, ClinicWorkingDaySummary, StaffMemberScheduleProfile

### Community 59 - "working-hours/page.tsx"
Cohesion: 0.38
Nodes (6): WorkingShiftInput, ClinicWorkingHoursPage(), getJalaliMonthDaysCount(), metadata, DayScheduleRecord, OfficialHolidayInfo

### Community 60 - "client-combobox.tsx"
Cohesion: 0.17
Nodes (28): CreatedClientSummary, ClientCombobox(), ClientComboboxItem, ClientComboboxProps, FA_DIGITS, toFa(), CitySelector(), CitySelectorCity() (+20 more)

### Community 61 - "AdminSidebar"
Cohesion: 0.57
Nodes (6): AdminSidebar(), AppSidebar(), SidebarContent(), SidebarFooter(), SidebarGroup(), SidebarHeader()

### Community 62 - "dot-field.tsx"
Cohesion: 0.15
Nodes (16): accelerate(), applyPointer(), applyShocks(), compression(), createField(), createNoise(), DefaultContent(), DotField() (+8 more)

### Community 63 - "combobox.tsx"
Cohesion: 0.14
Nodes (7): ComboboxChips(), ComboboxDirContext, ComboboxViewportContext, ComboboxVirtualizerContext, ComboboxVirtualizerHandle, ScrollArea(), ScrollBar()

### Community 64 - "accounting/actions.ts"
Cohesion: 0.47
Nodes (5): canManageAccounting(), createLedgerEntryAction(), deleteLedgerEntryAction(), handleDeleteEntry(), handleSaveEntry()

### Community 65 - "spaces/page.tsx"
Cohesion: 0.40
Nodes (4): ClinicSpacesPage(), metadata, ClinicServiceSummary, ClinicSpaceItem

### Community 66 - "postgres"
Cohesion: 0.13
Nodes (14): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, container_name, environment, image, ports, restart (+6 more)

### Community 67 - "SystemMessagesOverviewClient"
Cohesion: 1.00
Nodes (3): toggleClinicSystemCategoryAction(), SystemMessagesOverviewClient(), handleToggle()

### Community 68 - "Kavenegar REST API Integration"
Cohesion: 0.40
Nodes (4): Gotchas, Kavenegar REST API Integration, Steps, When to Use

### Community 70 - "dialog.tsx"
Cohesion: 0.29
Nodes (11): QuickActionModal(), QuickActionModalProps, Dialog(), DialogBackdrop(), DialogClose(), DialogDirContext, DialogHeader(), DialogPopup() (+3 more)

### Community 72 - "completeness-step1-section.tsx"
Cohesion: 0.31
Nodes (8): canManagePanelSettings(), saveFileCompletenessConfigAction(), saveNumberingSettingsAction(), CompletenessRuleItem, CompletenessStep1Section(), handleSave(), STEP1_RULES, handleSubmit()

### Community 76 - "ClinicSidebar.tsx"
Cohesion: 0.20
Nodes (18): ClinicBrandHeader(), ClinicSidebar(), COLLAPSIBLE_GROUPS, hasAccessToItem(), NavCollapsibleGroups(), NavGroupItem, NavLeafItem, NavSingleItem (+10 more)

### Community 78 - "iranian-bank.ts"
Cohesion: 0.26
Nodes (11): formatCardNumber(), formatShaba(), getIranianBankByCardNumber(), getIranianBankByShaba(), IranianBank, IranianBankId, iranianBanks, normalizeCardNumber() (+3 more)

### Community 79 - "use-media-query.ts"
Cohesion: 0.22
Nodes (12): usePickerShell(), ResponsiveTimePicker(), Breakpoint, BreakpointQuery, BREAKPOINTS, getServerSnapshot(), MediaQueryInput, parseQuery() (+4 more)

### Community 80 - "ClinicsManagementList.tsx"
Cohesion: 0.23
Nodes (10): ClinicsPage(), dynamic, getActivePlansForNewClinic(), getAdminClinicsList(), PlanOption, ClinicListProps, ClinicsManagementList(), ClinicUser (+2 more)

### Community 81 - "SmsBalanceOverview.tsx"
Cohesion: 0.20
Nodes (13): AdminSmsBalancePage(), dynamic, SmsBalanceOverview(), SmsBalanceOverviewProps, KAVENEGAR_SMS_COST_WITH_TAX, KAVENEGAR_VOICE_COST_WITH_TAX, KavenegarAccountSummary, Alert() (+5 more)

### Community 86 - "float.tsx"
Cohesion: 0.24
Nodes (7): FloatAlign, FloatSide, floatStyle(), themeOf(), useFloat(), react-dom@19.2.8, react-dom

### Community 87 - "messages/actions.ts"
Cohesion: 0.44
Nodes (7): refreshClientSmsStatusesAction(), handleRefreshStatuses(), formatKavenegarDeliveryLabel(), getKavenegarApiKey(), getKavenegarSmsStatusByMessageIds(), getKavenegarSmsStatusByReceptor(), KavenegarStatusEntry

### Community 88 - "services/actions.ts"
Cohesion: 0.25
Nodes (10): DefaultProductInput, deleteServiceAction(), deleteSubServiceAction(), OptionalSubServiceTimingInput, parseMinutes(), sanitizeTiming(), ServiceTimingInput, upsertServiceAction() (+2 more)

### Community 90 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, prisma, @prisma/client, @prisma/engines, sharp, unrs-resolver, workerd

### Community 91 - "sendOTPWithKavenegar Function"
Cohesion: 0.29
Nodes (8): KAVENEGAR_API_KEY Environment Variable, Kavenegar SMS Gateway, KAVENEGAR_VERIFY_TEMPLATE Environment Variable, OTP Flow, Phone Number Normalization, sendOTPWithKavenegar Function, toKavenegarReceptor Function, Verify Lookup Endpoint

### Community 92 - "seed.ts"
Cohesion: 0.27
Nodes (9): ALL_PERMISSION_KEYS, @prisma/adapter-pg@^7.10.1, adapter, main(), prisma, seedAramaClinic(), seedPlans(), seedSuperAdmin() (+1 more)

### Community 93 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, format, lint, start, typecheck, update

### Community 97 - "use-controllable-state.ts"
Cohesion: 0.38
Nodes (6): ChangeHandler, isFunction(), SetStateFn, useControllableState(), UseControllableStateParams, useUncontrolledState()

### Community 100 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^10.14.0, eslint-config-next@16.4.4, eslint, eslint-config-next

### Community 105 - "clinics-data.tsx"
Cohesion: 0.50
Nodes (3): ClinicUser, PlanType, sampleClinics

### Community 106 - "reset-user-password.ts"
Cohesion: 0.67
Nodes (3): main(), normalizePhone(), prisma

### Community 107 - "set-super-admin-password.ts"
Cohesion: 0.47
Nodes (5): dotenv@^18.0.9, dotenv, hashPasswordScrypt(), main(), normalizePhone()

## Knowledge Gaps
- **7 isolated node(s):** `shadcn/ui Component Library`, `Next.js Template`, `Next.js Agent Rules`, `KAVENEGAR_API_KEY Environment Variable`, `Kavenegar SMS Gateway` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 693 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `payouts-debts-client.tsx`, `Input`, `services-client-view.tsx`, `Button`, `Skeleton`, `clients-list-client.tsx`, `working-hours-client.tsx`, `SystemCategoryDetailClient.tsx`, `sms/types.ts`, `inventory-stock-in-client.tsx`, `invoice-wizard-container.tsx`, `package.json`, `sidebar.tsx`, `Badge`, `SmsAdminDashboard.tsx`, `AdminSidebar.tsx`, `dropdown-menu.tsx`, `calendar-client.tsx`, `dependencies`, `clinic-dashboard/(auth)/login/page.tsx`, `logout-button.tsx`, `drawer.tsx`, `calendar.tsx`, `utils.ts`, `date-picker.tsx`, `toast.tsx`, `font-settings-section.tsx`, `time-picker.tsx`, `ResponsiveTimePickerContent`, `financial-settings-client.tsx`, `hitbox.tsx`, `app/layout.tsx`, `staff-schedule-client.tsx`, `price-input.tsx`, `theme-presets-section.tsx`, `client-combobox.tsx`, `dot-field.tsx`, `combobox.tsx`, `dialog.tsx`, `completeness-step1-section.tsx`, `ClinicSidebar.tsx`, `use-media-query.ts`, `ClinicsManagementList.tsx`, `SmsBalanceOverview.tsx`, `float.tsx`, `use-controllable-state.ts`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **What connects `shadcn/ui Component Library`, `Next.js Template`, `Next.js Agent Rules` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `payouts-debts-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10087323095453177 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `payouts-debts-client.tsx`, `Input`, `services-client-view.tsx`, `templates/actions.ts`, `clients-list-client.tsx`, `working-hours-client.tsx`, `SystemCategoryDetailClient.tsx`, `sms/types.ts`, `inventory-stock-in-client.tsx`, `invoice-wizard-container.tsx`, `sidebar.tsx`, `Badge`, `SmsAdminDashboard.tsx`, `dropdown-menu.tsx`, `calendar-client.tsx`, `clinic-dashboard/(auth)/login/page.tsx`, `ClinicProfile`, `logout-button.tsx`, `react`, `drawer.tsx`, `calendar.tsx`, `date-picker.tsx`, `toast.tsx`, `clinic-dashboard/(dashboard)/layout.tsx`, `time-picker.tsx`, `ResponsiveTimePickerContent`, `financial-settings-client.tsx`, `staff-schedule-client.tsx`, `theme-presets-section.tsx`, `client-combobox.tsx`, `dialog.tsx`, `completeness-step1-section.tsx`, `ClinicsManagementList.tsx`, `SmsBalanceOverview.tsx`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Should `Input` be split into smaller, more focused modules?**
  _Cohesion score 0.06617826617826618 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `payouts-debts-client.tsx`, `Input`, `prisma.ts`, `services-client-view.tsx`, `templates/actions.ts`, `Button`, `clients/page.tsx`, `jalali.ts`, `clients-list-client.tsx`, `working-hours-client.tsx`, `SystemCategoryDetailClient.tsx`, `sms/types.ts`, `inventory-stock-in-client.tsx`, `normalizeIranPhone`, `permissions.ts`, `invoice-wizard-container.tsx`, `package.json`, `SmsAdminDashboard.tsx`, `AdminSidebar.tsx`, `calendar-client.tsx`, `dependencies`, `inventory/actions.ts`, `hasPermission`, `clinic-dashboard/(auth)/login/page.tsx`, `ClinicProfile`, `logout-button.tsx`, `react`, `clinic-dashboard/(dashboard)/layout.tsx`, `staff-schedule/actions.ts`, `getCurrentClinicContext`, `font-settings-section.tsx`, `financial-settings-client.tsx`, `clients/actions.ts`, `app/layout.tsx`, `spaces/actions.ts`, `staff-schedule-client.tsx`, `staff-schedule/page.tsx`, `working-hours/page.tsx`, `accounting/actions.ts`, `spaces/page.tsx`, `completeness-step1-section.tsx`, `ClinicSidebar.tsx`, `ClinicsManagementList.tsx`, `SmsBalanceOverview.tsx`, `messages/actions.ts`, `services/actions.ts`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `prisma.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.051203277009728626 - nodes in this community are weakly interconnected._