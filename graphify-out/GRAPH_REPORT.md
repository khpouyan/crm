# Graph Report - crm  (2026-12-07)

## Corpus Check
- 336 files · ~204,745 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 31 file(s) not represented in the graph (top: .woff2 20, (none) 8, .ico 1)

## Summary
- 2226 nodes · 8623 edges · 99 communities (90 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ac786b74`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- payouts-debts-client.tsx
- inventory-stock-in-client.tsx
- prisma.ts
- services-client-view.tsx
- templates/actions.ts
- Button
- Skeleton
- clients/page.tsx
- staff-schedule/actions.ts
- clients-list-client.tsx
- working-hours-client.tsx
- input-group.tsx
- system-category-detail-client.tsx
- next
- persian-date.ts
- sms/types.ts
- SelectContent
- normalizePersianDigits
- permissions.ts
- invoice-wizard-container.tsx
- package.json
- sidebar.tsx
- Badge
- SmsAdminDashboard
- admin-sidebar.tsx
- dropdown-menu.tsx
- calendar-client.tsx
- dependencies
- inventory/actions.ts
- medical-file/page.tsx
- clinic-dashboard/(auth)/login/page.tsx
- staffs/actions.ts
- client-messages-client.tsx
- Card
- persian-provinces.ts
- drawer.tsx
- calendar.tsx
- utils.ts
- components.json
- DateTimePickerProps
- toast.tsx
- clinic-dashboard/(dashboard)/layout.tsx
- staff-schedule-client.tsx
- clinic-dashboard/(dashboard)/page.tsx
- sms-category-manager.tsx
- time-picker.tsx
- date-picker.tsx
- clinic-profile.tsx
- hasPermission
- financial-settings-client.tsx
- font-settings-section.tsx
- spaces-client.tsx
- Clinic CRM & SaaS Platform Architect
- Components Catalog
- toGregorian
- price-input.tsx
- compilerOptions
- availability.ts
- normalize-persian-digits.ts
- working-hours/actions.ts
- client-combobox.tsx
- AdminSidebar
- dot-field.tsx
- combobox.tsx
- jalali.ts
- clinic-profile.tsx
- postgres
- logoutAction
- Kavenegar REST API Integration
- SidebarContextProps
- dialog.tsx
- iranian-bank.ts
- panel-settings-client.tsx
- Jalali Calendar (تقویم شمسی)
- packages-and-modules-card.tsx
- wheel-picker.tsx
- clinic-sidebar.tsx
- next-themes
- use-media-query.ts
- clinics/queries.ts
- SmsBalanceOverview.tsx
- float.tsx
- messages/actions.ts
- services/actions.ts
- allowBuilds
- sendOTPWithKavenegar Function
- seed.ts
- scripts
- eslint.config.mjs
- clinics-data.tsx
- reset-user-password.ts
- prisma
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
  .claude/skills/clinic-crm-architect/SKILL.md → components/clinic-dashboard/settings/panel-settings/font-settings-section.tsx
- `A. UI Theme, Font & Size Reverting on Navigation or Page Refresh` --references--> `applyShadcnThemePreset()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/clinic-dashboard/settings/panel-settings/theme-presets-section.tsx
- `Core Tech Stack, Auth & PersianLab UI Conventions` --references--> `CitySelector()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/ui/city-selector.tsx
- `Core Tech Stack, Auth & PersianLab UI Conventions` --references--> `DatePicker()`  [INFERRED]
  .claude/skills/clinic-crm-architect/SKILL.md → components/ui/date-picker.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Kavenegar OTP Integration** — docs_kavenegar_otp_sendotpwithkavenegar, docs_kavenegar_otp_tokavenegarreceptor, docs_kavenegar_otp_kavenegar_api_key, docs_kavenegar_otp_kavenegar_verify_template, docs_kavenegar_otp_verify_lookup_endpoint [EXTRACTED 1.00]

## Communities (99 total, 9 thin omitted)

### Community 0 - "payouts-debts-client.tsx"
Cohesion: 0.10
Nodes (68): canManageAccounting(), createAccountingDescriptionAction(), createLedgerEntryAction(), deleteAccountingDescriptionAction(), deleteBeneficiaryAction(), deleteLedgerEntryAction(), saveTaxSettingsAction(), ClientReferralsPage() (+60 more)

### Community 1 - "inventory-stock-in-client.tsx"
Cohesion: 0.08
Nodes (42): DefaultProductInput, CreateClinicDialog(), EMPTY_LOCATION, InventoryProductsClient(), handleSearchSubmit(), updateUrlParams(), InventoryProductsClientProps, ProductRow (+34 more)

### Community 2 - "prisma.ts"
Cohesion: 0.05
Nodes (50): ClaimsPage(), metadata, CommissionPage(), metadata, DebtsPage(), metadata, AccountingLayout(), metadata (+42 more)

### Community 3 - "services-client-view.tsx"
Cohesion: 0.07
Nodes (41): ServiceAttributeItem, getStaffsPageData(), toggleStaffActive(), metadata, StaffsPage(), InventoryStockOutClient(), ServicesClientView(), ServicesClientViewProps (+33 more)

### Community 4 - "templates/actions.ts"
Cohesion: 0.18
Nodes (26): deleteTemplateAction(), normalizeApprovalStatusFromKavenegar(), pickBestTemplateMessage(), requireSuperAdmin(), saveAndSendTemplateToKavenegarAction(), syncTemplatesFromKavenegarAction(), extractActionError(), handleDelete() (+18 more)

### Community 5 - "Button"
Cohesion: 0.12
Nodes (26): loginSuperAdminAction(), handleSubmit(), ModuleItem, PlanItem, Page(), scenarios, resolveLocationValue(), ClinicPlansTabProps (+18 more)

### Community 6 - "Skeleton"
Cohesion: 0.06
Nodes (34): ClaimsLoading(), CommissionLoading(), DebtsLoading(), PayoutsLoading(), ReceivablesLoading(), AccountingServicesLoading(), AccountingSettingsLoading(), AccountingWalletLoading() (+26 more)

### Community 7 - "clients/page.tsx"
Cohesion: 0.09
Nodes (29): GET(), ClientsPage(), CompletenessConfig, evaluateClientCompleteness(), metadata, InventoryLowStockPage(), metadata, InventoryProductsPage() (+21 more)

### Community 8 - "staff-schedule/actions.ts"
Cohesion: 0.16
Nodes (23): canEditTargetStaff(), ClinicShiftWindow, ClinicWorkingDayPolicy, deleteStaffScheduleAction(), GenerateBulkStaffScheduleInput, generateBulkStaffSchedulesAction(), getJalaliMonthDaysCount(), isClinicScheduleAdmin() (+15 more)

### Community 9 - "clients-list-client.tsx"
Cohesion: 0.09
Nodes (27): CLIENT_TAGS, ClientAdditionalInfoClient(), ClientAdditionalInfoClientProps, EDUCATION_OPTIONS, GENDER_OPTIONS, INSURANCE_OPTIONS, MARITAL_OPTIONS, CLIENT_TAGS (+19 more)

### Community 10 - "working-hours-client.tsx"
Cohesion: 0.15
Nodes (18): ShiftCategory, createShiftByCategory(), FA_DIGITS, formatCompactShiftRange(), formatSingleClockCompact(), getShiftModelLabel(), getShiftModelMeta(), OfficialHolidayInfo (+10 more)

### Community 11 - "input-group.tsx"
Cohesion: 0.25
Nodes (12): normalizeTypedTime(), ShiftTimeField(), commitTyped(), InputGroup(), InputGroupAddon(), inputGroupAddonVariants, InputGroupInput(), InputGroupTextarea() (+4 more)

### Community 12 - "system-category-detail-client.tsx"
Cohesion: 0.13
Nodes (32): CATEGORY_SETTING_MAP, createCareSmsTemplateAction(), createClinicCustomSystemMessageAction(), deleteCareSmsTemplateAction(), deleteClinicCustomSystemMessageAction(), setActiveClinicSystemMessageAction(), toggleCareSmsTemplateAction(), toggleClinicSystemCategoryAction() (+24 more)

### Community 13 - "next"
Cohesion: 0.13
Nodes (8): ALLOWED_MIME_TYPES, POST(), ClientProfileLayout(), ClientProfileShell(), ClientProfileShellProps, ADMIN_SESSION_COOKIE_NAME, nextConfig, next

### Community 14 - "persian-date.ts"
Cohesion: 0.05
Nodes (54): Calendar(), addMonths(), addYears(), calendarLib(), calendarLocale(), clampDate(), DateLocale, DateOptions (+46 more)

### Community 15 - "sms/types.ts"
Cohesion: 0.09
Nodes (43): CategoryTemplatesPage(), CategoryTemplatesPageProps, dynamic, AdminSmsTemplatesPage(), dynamic, SmsAdminDashboardProps, SmsCategoryManagerProps, SmsFallbackAndWebhooksProps (+35 more)

### Community 16 - "SelectContent"
Cohesion: 0.10
Nodes (33): createWalletTransactionAction(), settleInvoiceOrInstallmentAction(), SplitTimeSelect(), ClientFinancialRecordsClient(), handleSettleSubmit(), ClientFinancialRecordsClientProps, CREDIT_PROVIDERS, InvoiceRecord (+25 more)

### Community 17 - "normalizePersianDigits"
Cohesion: 0.11
Nodes (38): completeClinicRegistrationAction(), dispatchOtpCode(), inspectClinicMembership(), loginWithPasswordAction(), sendOtpAction(), sendRegistrationOtpAction(), verifyOtpAction(), handleSendOtp() (+30 more)

### Community 18 - "permissions.ts"
Cohesion: 0.14
Nodes (20): AccountingServicesPage(), metadata, ClientDetailReportPage(), metadata, EditClientInvoicePage(), metadata, parseAttributes(), metadata (+12 more)

### Community 19 - "invoice-wizard-container.tsx"
Cohesion: 0.10
Nodes (36): CircularStepper(), CircularStepperProps, STEPS, formatDateToHHMM(), getCurrentTimeHHMM(), InitialInvoiceEditData, InvoiceWizardContainer(), handleFinalSave() (+28 more)

### Community 20 - "package.json"
Cohesion: 0.07
Nodes (38): devDependencies, eslint-plugin-import@2.32.0, eslint-plugin-jsx-a11y@6.10.2, eslint-plugin-react@7.37.5, prettier@^3.8.3, prettier-plugin-tailwindcss@^0.8.0, prisma@7.10.1, tailwindcss@^4 (+30 more)

### Community 21 - "sidebar.tsx"
Cohesion: 0.11
Nodes (17): Sheet(), SheetContent(), SheetDescription(), SheetDirContext, SheetHeader(), SheetOverlay(), SheetPortal(), SheetSide (+9 more)

### Community 22 - "Badge"
Cohesion: 0.17
Nodes (10): AdminPlansPage(), handleSavePlan(), resetPlanForm(), TemplateDeleteScope, SmsFallbackAndWebhooks(), ApprovalBadge(), TemplateRemoteListCard(), TemplateRemoteListCardProps (+2 more)

### Community 23 - "SmsAdminDashboard"
Cohesion: 0.28
Nodes (15): createSmsPackageAction(), deleteAdminSmsTemplateAction(), deleteSmsWebhookAction(), requireSuperAdmin(), saveAdminSmsSettingsAction(), upsertAdminSmsTemplateAction(), upsertSmsWebhookAction(), SmsAdminDashboard() (+7 more)

### Community 24 - "admin-sidebar.tsx"
Cohesion: 0.23
Nodes (19): adminSidebarData, AdminSidebarProps, NavDashboard(), NavMain(), TeamSwitcher(), hasAccessToItem(), NavCollapsibleGroupRow(), NavCollapsibleGroups() (+11 more)

### Community 25 - "dropdown-menu.tsx"
Cohesion: 0.15
Nodes (19): deleteFullInvoiceAction(), NavUser(), ClientInvoiceCardItem, ClientInvoiceCards(), handleDeleteInvoice(), ClientInvoiceCardsProps, InvoiceCardServiceLine, NavFooterUser() (+11 more)

### Community 26 - "calendar-client.tsx"
Cohesion: 0.09
Nodes (31): metadata, AppointmentRecord, CalendarClient(), handleDateChange(), handleDeleteAppt(), handleLoadAutoSlots(), handleStatusChange(), handleSubmitAppointment() (+23 more)

### Community 27 - "dependencies"
Cohesion: 0.07
Nodes (28): dependencies, @base-ui/react@^1.8.0, class-variance-authority@^0.7.1, date-fns-jalali@4.4.0-0, @daypicker/persian@^10.0.2, input-otp@^1.5.0, lucide-react@^1.42.0, motion@^14.9.0 (+20 more)

### Community 28 - "inventory/actions.ts"
Cohesion: 0.21
Nodes (15): deleteClinicProductAction(), deleteProductBatchAction(), deleteStockOutAction(), requireInventoryWriteContext(), stockInBatchAction(), stockOutProductAction(), updateProductBatchAction(), updateStockOutAction() (+7 more)

### Community 29 - "medical-file/page.tsx"
Cohesion: 0.38
Nodes (5): updateClientMedicalRecordAction(), ClientMedicalFilePage(), metadata, ClientMedicalFileClient(), handleSubmit()

### Community 30 - "clinic-dashboard/(auth)/login/page.tsx"
Cohesion: 0.17
Nodes (17): setInitialPasswordAction(), LoginPage(), handlePasswordLogin(), handleResendOtp(), handleSetPassword(), RegisterFormContent(), handleResendOtp(), handleVerifyAndCreate() (+9 more)

### Community 31 - "staffs/actions.ts"
Cohesion: 0.14
Nodes (20): dynamic, PageProps, SingleClinicPage(), confirmClinicPlanPaymentAction(), createPlatformModuleAction(), getPlansPageDataAction(), requireSuperAdmin(), updateClinicStaffLimitAction() (+12 more)

### Community 32 - "client-messages-client.tsx"
Cohesion: 0.14
Nodes (20): addClientAttachmentAction(), deleteClientAttachmentAction(), sendClientQuickSmsAction(), AttachmentItem, ClientAttachmentsClient(), handleCreate(), handleDelete(), FILE_TYPES (+12 more)

### Community 33 - "Card"
Cohesion: 0.10
Nodes (47): AdminLoginPage(), DashboardPage(), ClinicDashboardPage(), ClinicInfoTab(), ClinicModulesTab(), ClinicPlansTab(), ClinicsManagementList(), CityCoverage (+39 more)

### Community 34 - "persian-provinces.ts"
Cohesion: 0.32
Nodes (5): CitySelectorContextValue, CitySelectorValue, PersianCity, PersianProvince, persianProvinces

### Community 35 - "drawer.tsx"
Cohesion: 0.11
Nodes (15): directionMap, DrawerBackdrop(), DrawerBar(), DrawerDirContext, DrawerMenuTrigger(), DrawerPopup(), DrawerPopupVariantContext, DrawerPosition (+7 more)

### Community 36 - "calendar.tsx"
Cohesion: 0.13
Nodes (24): CreatedClientSummary, ClientCombobox(), ClientComboboxProps, FA_DIGITS, toFa(), NicknameTooltipButton(), CalendarDayButton(), CalendarDayButtonProps (+16 more)

### Community 37 - "utils.ts"
Cohesion: 0.10
Nodes (11): DynamicSize, Hitbox(), HitboxProps, hitboxVariants, Size, sizes, PopoverDirContext, RadioGroupItem() (+3 more)

### Community 38 - "components.json"
Cohesion: 0.08
Nodes (23): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+15 more)

### Community 39 - "DateTimePickerProps"
Cohesion: 0.29
Nodes (8): DatePickerProps, DateTimePickerProps, DateTimePickerValue, PickerShellProps, TimePickerDigits, TimePickerHourFormat, TimePickerValue, CalendarType

### Community 40 - "toast.tsx"
Cohesion: 0.07
Nodes (35): RootLayout(), isTypingTarget(), ThemeHotkey(), onKeyDown(), ThemeProvider(), buttonVariants, AnchoredToastBody(), anchoredToastManager (+27 more)

### Community 41 - "clinic-dashboard/(dashboard)/layout.tsx"
Cohesion: 0.36
Nodes (8): AdminLayout(), dynamic, ClinicLayout(), SidebarInset(), SidebarProvider(), SidebarTrigger(), getCurrentSuperAdmin(), getClinicEnabledModuleKeys()

### Community 42 - "staff-schedule-client.tsx"
Cohesion: 0.09
Nodes (25): ClinicSpaceOption, ClinicWorkingDaySummary, FA_DIGITS, formatJalaliKey(), getCurrentJalaliYearMonth(), getHolidayTitleForDate(), getJalaliMonthDaysCount(), HOUR_OPTIONS (+17 more)

### Community 43 - "clinic-dashboard/(dashboard)/page.tsx"
Cohesion: 0.23
Nodes (12): dynamic, getDashboardData(), ClinicPackageData, DashboardStats, getClinicModulesAction(), getClinicPackageDataAction(), getDashboardStatsAction(), getLowStockAlertsAction() (+4 more)

### Community 44 - "sms-category-manager.tsx"
Cohesion: 0.16
Nodes (17): assignTemplateToCategoryAction(), deleteSmsCategoryAction(), requireSuperAdmin(), unassignTemplateFromCategoryAction(), upsertSmsCategoryAction(), VALID_SLOTS, AdminSmsCategoriesPage(), dynamic (+9 more)

### Community 45 - "time-picker.tsx"
Cohesion: 0.18
Nodes (16): clamp(), DEFAULT_VALUE, formatTimePickerValue(), from12Hour(), label(), pad(), periodOptions(), ResponsiveTimePickerContentProps (+8 more)

### Community 46 - "date-picker.tsx"
Cohesion: 0.08
Nodes (41): renderWizardBody(), createEmptyServiceBlock(), Step1Services(), commitTypedTime(), handleTherapistChange(), handleToggleSubService(), updateBlock(), PAYMENT_METHOD_OPTIONS (+33 more)

### Community 47 - "clinic-profile.tsx"
Cohesion: 0.15
Nodes (18): NumberingSettingsSection(), handleSubmit(), PanelSettingsClient(), PanelSettingsClientProps, IndicatorRect, indicatorStylesByVariant, staticActiveStylesByVariant, Tabs() (+10 more)

### Community 48 - "hasPermission"
Cohesion: 0.07
Nodes (38): deleteAppointmentAction(), getAvailableAppointmentSlotsAction(), normalizeIranPhoneLocal(), quickCreateClientAction(), QuickCreateClientInput, updateAppointmentStatusAction(), upsertAppointmentAction(), UpsertAppointmentInput (+30 more)

### Community 49 - "financial-settings-client.tsx"
Cohesion: 0.17
Nodes (17): canManageFinancialSettings(), deleteBankAccountAction(), deleteCreditProviderAction(), deletePaymentTerminalAction(), upsertBankAccountAction(), upsertCreditProviderAction(), upsertPaymentTerminalAction(), BankAccountItem (+9 more)

### Community 50 - "font-settings-section.tsx"
Cohesion: 0.19
Nodes (19): readStorageWithFallback(), UserAppearanceSync(), applyFontPreferences(), FONT_SIZE_OPTIONS, FontOption, FontSettingsSection(), handleFontChange(), handleSizeChange() (+11 more)

### Community 51 - "spaces-client.tsx"
Cohesion: 0.13
Nodes (13): ClinicServiceSummary, ClinicSpaceItem, FA_DIGITS, getSpaceTypeLabel(), KANBAN_COLUMNS, KanbanColumnConfig, SpacesKanbanClient(), handleDeleteSpace() (+5 more)

### Community 52 - "Clinic CRM & SaaS Platform Architect"
Cohesion: 0.17
Nodes (11): A. UI Theme, Font & Size Reverting on Navigation or Page Refresh, B. Git Push Rejection After Local Reset / History Divergence, C. Emergency Password Reset Script & Login Troubleshooting (`scripts/reset-user-password.ts`), Clinic CRM & SaaS Platform Architect, Core Domain Business Rules, Core Tech Stack, Auth & PersianLab UI Conventions, D. Appointment Booking SMS Testing Workflow, Data Export Architecture (Excel / JSON) (+3 more)

### Community 53 - "Components Catalog"
Cohesion: 0.20
Nodes (9): Components Catalog, Core Guides, Feedback, Display, Media, Chat & Misc, Form & Input, Layout & Navigation, Overlays & Dialogs, PersianLabs UI, Registry & Installation (+1 more)

### Community 54 - "toGregorian"
Cohesion: 0.25
Nodes (16): CalendarPage(), getJalaliMonthDaysCount(), parseJalaliDateParam(), utcDateToJalaliStr(), applyBulkMonthWorkingHoursAction(), getDaysInJalaliMonth(), jalaliDayToUtcMidnight(), ClinicWorkingHoursPage() (+8 more)

### Community 55 - "price-input.tsx"
Cohesion: 0.17
Nodes (14): clamp(), countDigits(), extendDeletionToDigit(), formatValue(), offsetAfterDigitCount(), handleBlur(), handleChange(), PriceInputProps (+6 more)

### Community 56 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 57 - "availability.ts"
Cohesion: 0.19
Nodes (19): addIssue(), AvailableSlotSuggestion, BLOCKING_APPOINTMENT_STATUSES, computeAppointmentSchedule(), ComputedAppointmentSchedule, EffectiveServiceTiming, evaluateAppointmentSlot(), EvaluateSlotInput (+11 more)

### Community 58 - "normalize-persian-digits.ts"
Cohesion: 0.18
Nodes (8): gregorianUtcToJalaliKey(), metadata, StaffScheduleSettingsPage(), updateClinicProfileAction(), canManagePanelSettings(), saveNumberingSettingsAction(), handleSubmit(), persianAndArabicDigits

### Community 59 - "working-hours/actions.ts"
Cohesion: 0.22
Nodes (12): BulkApplyMonthWorkingHoursInput, canManageWorkingHours(), parseUtcDayDate(), resetClinicWorkingDayAction(), sanitizeShifts(), upsertClinicWorkingDayAction(), UpsertWorkingDayInput, WorkingShiftInput (+4 more)

### Community 60 - "client-combobox.tsx"
Cohesion: 0.20
Nodes (21): CitySelector(), CitySelectorCity(), CitySelectorContext, CitySelectorLocale, CitySelectorProvince(), EMPTY_VALUE, STRINGS, useAutoLocale() (+13 more)

### Community 61 - "AdminSidebar"
Cohesion: 0.47
Nodes (8): AdminSidebar(), AppSidebar(), ClinicSidebar(), SidebarContent(), SidebarFooter(), SidebarGroup(), SidebarHeader(), SidebarRail()

### Community 62 - "dot-field.tsx"
Cohesion: 0.15
Nodes (16): accelerate(), applyPointer(), applyShocks(), compression(), createField(), createNoise(), DefaultContent(), DotField() (+8 more)

### Community 63 - "combobox.tsx"
Cohesion: 0.13
Nodes (8): ComboboxChip(), ComboboxChips(), ComboboxDirContext, ComboboxViewportContext, ComboboxVirtualizerContext, ComboboxVirtualizerHandle, ScrollArea(), ScrollBar()

### Community 64 - "jalali.ts"
Cohesion: 0.24
Nodes (16): BREAKS, d2g(), d2j(), div(), FA, g2d(), isLeapJalaliYear(), j2d() (+8 more)

### Community 65 - "clinic-profile.tsx"
Cohesion: 0.13
Nodes (27): createClinicByAdminAction(), generateNextClinicId(), getClinicConfigObject(), requireSuperAdmin(), saveClinicInfoAction(), saveClinicModulesAction(), saveClinicPlanAction(), ClinicInfoTabProps (+19 more)

### Community 66 - "postgres"
Cohesion: 0.13
Nodes (14): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, container_name, environment, image, ports, restart (+6 more)

### Community 67 - "logoutAction"
Cohesion: 0.67
Nodes (3): logoutAction(), handleLogout(), destroySession()

### Community 68 - "Kavenegar REST API Integration"
Cohesion: 0.40
Nodes (4): Gotchas, Kavenegar REST API Integration, Steps, When to Use

### Community 70 - "dialog.tsx"
Cohesion: 0.29
Nodes (11): QuickActionModal(), QuickActionModalProps, Dialog(), DialogBackdrop(), DialogClose(), DialogDirContext, DialogHeader(), DialogPopup() (+3 more)

### Community 71 - "iranian-bank.ts"
Cohesion: 0.26
Nodes (11): formatCardNumber(), formatShaba(), getIranianBankByCardNumber(), getIranianBankByShaba(), IranianBank, IranianBankId, iranianBanks, normalizeCardNumber() (+3 more)

### Community 72 - "panel-settings-client.tsx"
Cohesion: 0.39
Nodes (6): saveFileCompletenessConfigAction(), CompletenessRuleItem, CompletenessStep1Section(), handleSave(), STEP1_RULES, Switch()

### Community 73 - "Jalali Calendar (تقویم شمسی)"
Cohesion: 0.25
Nodes (7): 1. The Calendar & Months, 2. Week and Weekend, 3. Time Zone, 4. Storage and Transport, 5. Display Formats, 6. Using `Intl` vs. Converters, Jalali Calendar (تقویم شمسی)

### Community 74 - "packages-and-modules-card.tsx"
Cohesion: 0.29
Nodes (6): defaultModulesList, defaultPackagesList, iconBgMap, iconMap, PackageItem, PackagesAndModulesProps

### Community 75 - "wheel-picker.tsx"
Cohesion: 0.29
Nodes (6): WheelPicker(), WheelPickerClassNames, WheelPickerOption, WheelPickerValue, @ncdai/react-wheel-picker@^1.2.3, @ncdai/react-wheel-picker

### Community 76 - "clinic-sidebar.tsx"
Cohesion: 0.17
Nodes (13): ClinicBrandHeader(), COLLAPSIBLE_GROUPS, NavGroupItem, NavLeafItem, NavSingleItem, NavSubItem, SECONDARY_ITEMS, SidebarClinicProp (+5 more)

### Community 79 - "use-media-query.ts"
Cohesion: 0.27
Nodes (10): Breakpoint, BreakpointQuery, BREAKPOINTS, getServerSnapshot(), MediaQueryInput, parseQuery(), resolveMax(), resolveMin() (+2 more)

### Community 80 - "clinics/queries.ts"
Cohesion: 0.29
Nodes (8): ClinicsPage(), dynamic, getActivePlansForNewClinic(), getAdminClinicsList(), PlanOption, ClinicListProps, ClinicUser, CreateClinicDialogProps

### Community 81 - "SmsBalanceOverview.tsx"
Cohesion: 0.20
Nodes (12): AdminSmsBalancePage(), dynamic, SmsBalanceOverview(), SmsBalanceOverviewProps, KAVENEGAR_SMS_COST_WITH_TAX, KAVENEGAR_VOICE_COST_WITH_TAX, Alert(), AlertDescription() (+4 more)

### Community 86 - "float.tsx"
Cohesion: 0.24
Nodes (7): FloatAlign, FloatSide, floatStyle(), themeOf(), useFloat(), react-dom@19.2.8, react-dom

### Community 87 - "messages/actions.ts"
Cohesion: 0.44
Nodes (7): refreshClientSmsStatusesAction(), handleRefreshStatuses(), formatKavenegarDeliveryLabel(), getKavenegarApiKey(), getKavenegarSmsStatusByMessageIds(), getKavenegarSmsStatusByReceptor(), KavenegarStatusEntry

### Community 88 - "services/actions.ts"
Cohesion: 0.29
Nodes (9): deleteServiceAction(), deleteSubServiceAction(), OptionalSubServiceTimingInput, parseMinutes(), sanitizeTiming(), ServiceTimingInput, upsertServiceAction(), upsertSubServiceAction() (+1 more)

### Community 90 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, prisma, @prisma/client, @prisma/engines, sharp, unrs-resolver, workerd

### Community 91 - "sendOTPWithKavenegar Function"
Cohesion: 0.29
Nodes (8): KAVENEGAR_API_KEY Environment Variable, Kavenegar SMS Gateway, KAVENEGAR_VERIFY_TEMPLATE Environment Variable, OTP Flow, Phone Number Normalization, sendOTPWithKavenegar Function, toKavenegarReceptor Function, Verify Lookup Endpoint

### Community 92 - "seed.ts"
Cohesion: 0.19
Nodes (11): bcryptjs@^3.0.3, @prisma/adapter-pg@^7.10.1, adapter, main(), prisma, seedAramaClinic(), seedPlans(), seedSuperAdmin() (+3 more)

### Community 93 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, format, lint, start, typecheck, update

### Community 100 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^10.14.0, eslint-config-next@16.4.4, eslint, eslint-config-next

### Community 105 - "clinics-data.tsx"
Cohesion: 0.50
Nodes (3): ClinicUser, PlanType, sampleClinics

### Community 106 - "reset-user-password.ts"
Cohesion: 0.67
Nodes (3): main(), normalizePhone(), prisma

### Community 107 - "prisma"
Cohesion: 0.19
Nodes (8): ClientAdditionalInfoPage(), metadata, prisma, dotenv@^18.0.9, dotenv, hashPasswordScrypt(), main(), normalizePhone()

## Knowledge Gaps
- **7 isolated node(s):** `shadcn/ui Component Library`, `Next.js Template`, `Next.js Agent Rules`, `KAVENEGAR_API_KEY Environment Variable`, `Kavenegar SMS Gateway` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 695 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button()` connect `Button` to `payouts-debts-client.tsx`, `inventory-stock-in-client.tsx`, `services-client-view.tsx`, `clients/page.tsx`, `clients-list-client.tsx`, `working-hours-client.tsx`, `input-group.tsx`, `system-category-detail-client.tsx`, `sms/types.ts`, `SelectContent`, `invoice-wizard-container.tsx`, `sidebar.tsx`, `Badge`, `dropdown-menu.tsx`, `calendar-client.tsx`, `medical-file/page.tsx`, `clinic-dashboard/(auth)/login/page.tsx`, `client-messages-client.tsx`, `Card`, `drawer.tsx`, `calendar.tsx`, `toast.tsx`, `clinic-dashboard/(dashboard)/layout.tsx`, `staff-schedule-client.tsx`, `sms-category-manager.tsx`, `time-picker.tsx`, `date-picker.tsx`, `clinic-profile.tsx`, `financial-settings-client.tsx`, `font-settings-section.tsx`, `spaces-client.tsx`, `dialog.tsx`, `panel-settings-client.tsx`, `packages-and-modules-card.tsx`, `clinic-sidebar.tsx`, `SmsBalanceOverview.tsx`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **What connects `shadcn/ui Component Library`, `Next.js Template`, `Next.js Agent Rules` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `payouts-debts-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10373200117543344 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `payouts-debts-client.tsx`, `inventory-stock-in-client.tsx`, `services-client-view.tsx`, `Skeleton`, `clients-list-client.tsx`, `working-hours-client.tsx`, `input-group.tsx`, `system-category-detail-client.tsx`, `sms/types.ts`, `SelectContent`, `invoice-wizard-container.tsx`, `package.json`, `sidebar.tsx`, `Badge`, `admin-sidebar.tsx`, `dropdown-menu.tsx`, `calendar-client.tsx`, `dependencies`, `clinic-dashboard/(auth)/login/page.tsx`, `client-messages-client.tsx`, `Card`, `drawer.tsx`, `calendar.tsx`, `utils.ts`, `toast.tsx`, `staff-schedule-client.tsx`, `sms-category-manager.tsx`, `time-picker.tsx`, `date-picker.tsx`, `clinic-profile.tsx`, `financial-settings-client.tsx`, `font-settings-section.tsx`, `spaces-client.tsx`, `price-input.tsx`, `client-combobox.tsx`, `dot-field.tsx`, `combobox.tsx`, `clinic-profile.tsx`, `dialog.tsx`, `panel-settings-client.tsx`, `packages-and-modules-card.tsx`, `wheel-picker.tsx`, `clinic-sidebar.tsx`, `use-media-query.ts`, `SmsBalanceOverview.tsx`, `float.tsx`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **Should `inventory-stock-in-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08405797101449275 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `payouts-debts-client.tsx`, `inventory-stock-in-client.tsx`, `prisma.ts`, `services-client-view.tsx`, `templates/actions.ts`, `Button`, `clients/page.tsx`, `staff-schedule/actions.ts`, `clients-list-client.tsx`, `working-hours-client.tsx`, `system-category-detail-client.tsx`, `sms/types.ts`, `SelectContent`, `normalizePersianDigits`, `permissions.ts`, `invoice-wizard-container.tsx`, `package.json`, `SmsAdminDashboard`, `admin-sidebar.tsx`, `dropdown-menu.tsx`, `calendar-client.tsx`, `dependencies`, `inventory/actions.ts`, `medical-file/page.tsx`, `clinic-dashboard/(auth)/login/page.tsx`, `staffs/actions.ts`, `client-messages-client.tsx`, `Card`, `toast.tsx`, `clinic-dashboard/(dashboard)/layout.tsx`, `staff-schedule-client.tsx`, `sms-category-manager.tsx`, `date-picker.tsx`, `hasPermission`, `financial-settings-client.tsx`, `font-settings-section.tsx`, `spaces-client.tsx`, `normalize-persian-digits.ts`, `working-hours/actions.ts`, `clinic-profile.tsx`, `panel-settings-client.tsx`, `packages-and-modules-card.tsx`, `clinic-sidebar.tsx`, `SmsBalanceOverview.tsx`, `messages/actions.ts`, `services/actions.ts`, `prisma`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `prisma.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0546583850931677 - nodes in this community are weakly interconnected._