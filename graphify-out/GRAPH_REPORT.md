# Graph Report - crm  (2026-12-06)

## Corpus Check
- 413 files · ~275,829 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 36 file(s) not represented in the graph (top: .woff2 20, (none) 8, .prisma 5)

## Summary
- 2749 nodes · 11191 edges · 115 communities (106 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- Community 84
- Community 85
- Community 86
- Community 87
- Community 88
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 94
- Community 95
- Community 96
- Community 97
- Community 98
- Community 99
- Community 100
- Community 101
- Community 102
- Community 103
- Community 104
- Community 105
- Community 106
- Community 107
- Community 110
- Community 111
- Community 113

## God Nodes (most connected - your core abstractions)
1. `Button()` - 236 edges
2. `getCurrentClinicContext()` - 216 edges
3. `next` - 176 edges
4. `react` - 171 edges
5. `lucide-react` - 150 edges
6. `Badge()` - 145 edges
7. `hasPermission()` - 139 edges
8. `Card()` - 135 edges
9. `CardContent()` - 131 edges
10. `CardHeader()` - 129 edges

## Surprising Connections (you probably didn't know these)
- `NavSingleItem` --references--> `PermissionKey`  [EXTRACTED]
  components/clinic-dashboard/ClinicSidebar.tsx → lib/permissions.ts
- `NavLeafItem` --references--> `PermissionKey`  [EXTRACTED]
  components/clinic-dashboard/ClinicSidebar.tsx → lib/permissions.ts
- `NavSubItem` --references--> `PermissionKey`  [EXTRACTED]
  components/clinic-dashboard/ClinicSidebar.tsx → lib/permissions.ts
- `NavGroupItem` --references--> `PermissionKey`  [EXTRACTED]
  components/clinic-dashboard/ClinicSidebar.tsx → lib/permissions.ts
- `ClaimsPage()` --calls--> `ClaimsReportClient()`  [EXTRACTED]
  .apply-backups/2026-11-29T11-00-45-736Z/app/clinic-dashboard/(dashboard)/accounting/claims/page.tsx → components/clinic-dashboard/accounting/claims-report-client.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Kavenegar OTP Integration** — docs_kavenegar_otp_sendotpwithkavenegar, docs_kavenegar_otp_tokavenegarreceptor, docs_kavenegar_otp_kavenegar_api_key, docs_kavenegar_otp_kavenegar_verify_template, docs_kavenegar_otp_verify_lookup_endpoint [EXTRACTED 1.00]

## Communities (115 total, 9 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.10
Nodes (64): AccountingStatCard(), CollapsibleFilterPanel(), CollapsibleFilterPanelProps, formatJalaliShort(), formatTimeShort(), formatToman(), getTodayDate(), getYesterdayRange() (+56 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (66): addClientAttachmentAction(), deleteClientAttachmentAction(), sendClientQuickSmsAction(), ClientMessagesClient(), handleSend(), SmsLogItem, FA_DIGITS, getSpaceTypeLabel() (+58 more)

### Community 2 - "Community 2"
Cohesion: 0.04
Nodes (53): ClaimsPage(), metadata, CommissionPage(), metadata, DebtsPage(), metadata, metadata, PayoutsPage() (+45 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (63): deleteClinicProductAction(), deleteProductBatchAction(), deleteStockOutAction(), requireInventoryWriteContext(), stockInBatchAction(), stockOutProductAction(), updateProductBatchAction(), updateStockOutAction() (+55 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (60): saveAndSendTemplateToKavenegarAction(), deleteTemplateAction(), normalizeApprovalStatusFromKavenegar(), pickBestTemplateMessage(), requireSuperAdmin(), saveAndSendTemplateToKavenegarAction(), syncTemplatesFromKavenegarAction(), deleteTemplateAction() (+52 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (35): ModuleItem, PlanItem, updateClientMedicalRecordAction(), SmsCategoryManagerProps, TOKEN_SLOTS, TemplateFormCardProps, TOKEN_SLOTS, InventorySalesReportClientProps (+27 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (34): ClaimsLoading(), CommissionLoading(), DebtsLoading(), PayoutsLoading(), ReceivablesLoading(), AccountingServicesLoading(), AccountingSettingsLoading(), AccountingWalletLoading() (+26 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (42): GET(), ClientsPage(), CompletenessConfig, evaluateClientCompleteness(), metadata, InventoryLowStockPage(), metadata, InventoryProductsPage() (+34 more)

### Community 8 - "Community 8"
Cohesion: 0.07
Nodes (60): CalendarPage(), getJalaliMonthDaysCount(), metadata, parseJalaliDateParam(), utcDateToJalaliStr(), gregorianUtcToJalaliKey(), metadata, StaffScheduleSettingsPage() (+52 more)

### Community 9 - "Community 9"
Cohesion: 0.08
Nodes (51): unassignTemplateFromCategoryAction(), deleteTemplateAction(), normalizeApprovalStatusFromKavenegar(), pickBestTemplateMessage(), requireSuperAdmin(), saveAndSendTemplateToKavenegarAction(), syncTemplatesFromKavenegarAction(), TemplateManagerClient() (+43 more)

### Community 10 - "Community 10"
Cohesion: 0.07
Nodes (46): CalendarClient(), CalendarClientProps, dateToJalaliString(), FA_DIGITS, getCurrentSystemTimeHHmm(), HOURS_LIST, JALALI_MONTH_NAMES, normalizeTypedHHmm() (+38 more)

### Community 11 - "Community 11"
Cohesion: 0.06
Nodes (35): assignTemplateToCategoryAction(), deleteSmsCategoryAction(), requireSuperAdmin(), upsertSmsCategoryAction(), AdminSmsCategoriesPage(), AdminSmsCategoriesPage(), SmsCategoryManager(), handleDeleteCategory() (+27 more)

### Community 12 - "Community 12"
Cohesion: 0.08
Nodes (50): CATEGORY_SETTING_MAP, createCareSmsTemplateAction(), createClinicCustomSystemMessageAction(), deleteCareSmsTemplateAction(), deleteClinicCustomSystemMessageAction(), setActiveClinicSystemMessageAction(), toggleCareSmsTemplateAction(), ClinicSystemCategoryDetailPage() (+42 more)

### Community 13 - "Community 13"
Cohesion: 0.05
Nodes (40): ALLOWED_MIME_TYPES, POST(), AccountingLayout(), deleteAppointmentAction(), updateAppointmentStatusAction(), createWalletTransactionAction(), settleInvoiceOrInstallmentAction(), updateClientMetaAction() (+32 more)

### Community 14 - "Community 14"
Cohesion: 0.07
Nodes (41): Calendar(), addMonths(), addYears(), calendarLib(), calendarLocale(), clampDate(), DateLocale, DateOptions (+33 more)

### Community 15 - "Community 15"
Cohesion: 0.09
Nodes (40): VALID_SLOTS, CategoryTemplatesPage(), CategoryTemplatesPageProps, dynamic, dynamic, AdminSmsTemplatesPage(), dynamic, dynamic (+32 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (40): ClientReferralsPage(), metadata, InventoryServiceUsagePage(), InventorySuppliersPage(), ClientReferralsPage(), metadata, InventoryServiceUsagePage(), InventorySalesReportClient() (+32 more)

### Community 17 - "Community 17"
Cohesion: 0.15
Nodes (37): loginSuperAdminAction(), completeClinicRegistrationAction(), dispatchOtpCode(), inspectClinicMembership(), loginWithPasswordAction(), logoutAction(), sendOtpAction(), sendRegistrationOtpAction() (+29 more)

### Community 18 - "Community 18"
Cohesion: 0.09
Nodes (33): AccountingServicesPage(), metadata, ClientDetailReportPage(), metadata, EditClientInvoicePage(), metadata, parseAttributes(), metadata (+25 more)

### Community 19 - "Community 19"
Cohesion: 0.10
Nodes (37): saveMultiServiceInvoiceAction(), CircularStepper(), CircularStepperProps, STEPS, formatDateToHHMM(), getCurrentTimeHHMM(), InitialInvoiceEditData, InvoiceWizardContainer() (+29 more)

### Community 20 - "Community 20"
Cohesion: 0.07
Nodes (38): devDependencies, eslint-plugin-import@2.32.0, eslint-plugin-jsx-a11y@6.10.2, eslint-plugin-react@7.37.5, prettier@^3.8.3, prettier-plugin-tailwindcss@^0.8.0, prisma@7.10.1, tailwindcss@^4 (+30 more)

### Community 21 - "Community 21"
Cohesion: 0.11
Nodes (28): AdminSidebar(), AdminSidebar(), AdminSidebar(), ClinicSidebar(), AdminSidebar(), AppSidebar(), ClinicSidebar(), Sheet() (+20 more)

### Community 22 - "Community 22"
Cohesion: 0.11
Nodes (29): TemplateDeleteScope, ApprovalBadge(), TemplateRemoteListCard(), TemplateRemoteListCardProps, ApprovalBadge(), TemplateRemoteListCard(), TemplateRemoteListCardProps, ApprovalBadge() (+21 more)

### Community 23 - "Community 23"
Cohesion: 0.12
Nodes (32): createSmsPackageAction(), deleteAdminSmsTemplateAction(), deleteSmsWebhookAction(), requireSuperAdmin(), saveAdminSmsSettingsAction(), upsertAdminSmsTemplateAction(), upsertSmsWebhookAction(), AdminSmsBalancePage() (+24 more)

### Community 24 - "Community 24"
Cohesion: 0.23
Nodes (33): adminSidebarData, AdminSidebarProps, NavDashboard(), NavMain(), TeamSwitcher(), adminSidebarData, AdminSidebarProps, NavDashboard() (+25 more)

### Community 25 - "Community 25"
Cohesion: 0.19
Nodes (28): deleteFullInvoiceAction(), NavUser(), NavUser(), NavUser(), ClinicSidebar(), NavFooterUser(), adminSidebarData, AdminSidebarProps (+20 more)

### Community 26 - "Community 26"
Cohesion: 0.11
Nodes (25): AdminLoginPage(), ClinicDashboardPage(), createBulkSmsCampaignAction(), TemplateFormCard(), ClinicPlansTab(), AlertItem, ClinicAlertsCard(), defaultAlertsList (+17 more)

### Community 27 - "Community 27"
Cohesion: 0.06
Nodes (33): dependencies, @base-ui/react@^1.8.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, date-fns@^4.4.0, date-fns-jalali@4.4.0-0, @daypicker/persian@^10.0.2, input-otp@^1.5.0 (+25 more)

### Community 28 - "Community 28"
Cohesion: 0.10
Nodes (27): SmsCategoryManagerProps, TOKEN_SLOTS, TemplateFormCard(), TemplateFormCardProps, TemplateFormValues, TOKEN_SLOTS, AdminSmsFinancialStats, AdminSmsSettingsData (+19 more)

### Community 29 - "Community 29"
Cohesion: 0.13
Nodes (29): getAvailableAppointmentSlotsAction(), normalizeIranPhoneLocal(), quickCreateClientAction(), QuickCreateClientInput, upsertAppointmentAction(), UpsertAppointmentInput, UpsertAppointmentResult, UpsertAppointmentResult (+21 more)

### Community 30 - "Community 30"
Cohesion: 0.19
Nodes (22): setInitialPasswordAction(), LoginPage(), RegisterFormContent(), RegisterPage(), ShiftTimeField(), FieldSeparator(), InputGroup(), InputGroupAddon() (+14 more)

### Community 31 - "Community 31"
Cohesion: 0.15
Nodes (25): createClinicByAdminAction(), generateNextClinicId(), getClinicConfigObject(), requireSuperAdmin(), saveClinicInfoAction(), saveClinicModulesAction(), saveClinicPlanAction(), ClinicInfoTabProps (+17 more)

### Community 32 - "Community 32"
Cohesion: 0.09
Nodes (26): canSee(), ClinicSidebarProps, COLLAPSIBLE_GROUPS, hasModuleAccess(), NavGroupItem, NavLeafItem, NavSingleItem, NavSubItem (+18 more)

### Community 33 - "Community 33"
Cohesion: 0.21
Nodes (19): DashboardPage(), CityCoverage, ClinicsDistributionCard(), defaultCities, CloudStorageCard(), StorageProps, DashboardView(), defaultServers (+11 more)

### Community 34 - "Community 34"
Cohesion: 0.13
Nodes (19): updateClinicProfileAction(), ClinicProfileClient(), handleSubmit(), ClinicProfileClientProps, CitySelector(), CitySelectorContext, CitySelectorContextValue, CitySelectorLocale (+11 more)

### Community 35 - "Community 35"
Cohesion: 0.11
Nodes (17): directionMap, Drawer(), DrawerBackdrop(), DrawerBar(), DrawerDirContext, DrawerMenuTrigger(), DrawerPopup(), DrawerPopupVariantContext (+9 more)

### Community 36 - "Community 36"
Cohesion: 0.13
Nodes (21): CreatedClientSummary, ClientComboboxItem, ClientComboboxProps, FA_DIGITS, toFa(), NicknameTooltipButton(), CalendarDayButton(), CalendarDayButtonProps (+13 more)

### Community 37 - "Community 37"
Cohesion: 0.10
Nodes (11): ComboboxChip(), DynamicSize, Hitbox(), HitboxProps, hitboxVariants, Size, sizes, RadioGroupItem() (+3 more)

### Community 38 - "Community 38"
Cohesion: 0.08
Nodes (23): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+15 more)

### Community 39 - "Community 39"
Cohesion: 0.14
Nodes (20): DatePickerCalendarProps, DatePickerConfirmMode, DatePickerDefaultValue, DatePickerPresentation, DatePickerProps, DateTimePicker(), DateTimePickerProps, DateTimePickerValue (+12 more)

### Community 40 - "Community 40"
Cohesion: 0.12
Nodes (21): AnchoredToastBody(), anchoredToastManager, AnchoredToastProvider(), AnchoredToastProviderProps, AnchoredToasts(), getSwipeDirection(), ManagedToast, PhysicalToastPosition (+13 more)

### Community 41 - "Community 41"
Cohesion: 0.22
Nodes (15): AdminLayout(), dynamic, ClinicLayout(), checkClinicExportCapability(), ExportEntityType, ClinicLayout(), ModeToggle(), SidebarInset() (+7 more)

### Community 42 - "Community 42"
Cohesion: 0.18
Nodes (21): canEditTargetStaff(), ClinicShiftWindow, ClinicWorkingDayPolicy, deleteStaffScheduleAction(), GenerateBulkStaffScheduleInput, generateBulkStaffSchedulesAction(), getJalaliMonthDaysCount(), isClinicScheduleAdmin() (+13 more)

### Community 43 - "Community 43"
Cohesion: 0.19
Nodes (17): canManageFinancialSettings(), deleteBankAccountAction(), deleteCreditProviderAction(), deletePaymentTerminalAction(), upsertBankAccountAction(), upsertCreditProviderAction(), upsertPaymentTerminalAction(), BankAccountItem (+9 more)

### Community 44 - "Community 44"
Cohesion: 0.19
Nodes (19): applyFontPreferences(), FONT_SIZE_OPTIONS, FontOption, FontSettingsSection(), handleFontChange(), handleSizeChange(), FontSizeOption, getUserFontSizeStorageKey() (+11 more)

### Community 45 - "Community 45"
Cohesion: 0.15
Nodes (20): clamp(), DEFAULT_VALUE, formatTimePickerValue(), from12Hour(), label(), pad(), periodOptions(), ResponsiveTimePickerContentProps (+12 more)

### Community 46 - "Community 46"
Cohesion: 0.11
Nodes (11): TemplateFormCard(), TemplateFormCard(), handleInsertCategoryButton(), insertAtCursor(), ClinicInfoTab(), resolveLocationValue(), SmsFallbackAndWebhooks(), SmsPricingAndPackages() (+3 more)

### Community 47 - "Community 47"
Cohesion: 0.20
Nodes (18): canManageAccounting(), createAccountingDescriptionAction(), createLedgerEntryAction(), deleteAccountingDescriptionAction(), deleteBeneficiaryAction(), deleteLedgerEntryAction(), saveTaxSettingsAction(), upsertBeneficiaryAction() (+10 more)

### Community 48 - "Community 48"
Cohesion: 0.12
Nodes (19): createClientAction(), CreateClientInput, deleteClientAction(), InvoiceInstallmentItemInput, InvoicePaymentItemInput, quickUpdateClientAction(), QuickUpdateClientInput, restoreConsumablesToInventory() (+11 more)

### Community 49 - "Community 49"
Cohesion: 0.15
Nodes (14): Page(), scenarios, ClinicModulesTab(), ClientProfileHeader(), ClientProfileHeaderProps, DEFAULT_NEW_PERMISSIONS, ServiceItem, StaffItem (+6 more)

### Community 50 - "Community 50"
Cohesion: 0.18
Nodes (13): RootLayout(), RootLayout(), isTypingTarget(), ThemeHotkey(), onKeyDown(), ThemeProvider(), ToastProvider(), fontVariables (+5 more)

### Community 51 - "Community 51"
Cohesion: 0.11
Nodes (16): AdminSmsFinancialStats, AdminSmsSettingsData, AdminSmsTemplateItem, DEFAULT_ADMIN_SMS_TEMPLATES, KAVENEGAR_SMS_COST_WITH_TAX, KAVENEGAR_VOICE_COST_WITH_TAX, KavenegarAccountSummary, KavenegarTokenSlot (+8 more)

### Community 52 - "Community 52"
Cohesion: 0.11
Nodes (16): AdminSmsFinancialStats, AdminSmsSettingsData, AdminSmsTemplateItem, DEFAULT_ADMIN_SMS_TEMPLATES, KAVENEGAR_SMS_COST_WITH_TAX, KAVENEGAR_VOICE_COST_WITH_TAX, KavenegarAccountSummary, KavenegarTokenSlot (+8 more)

### Community 53 - "Community 53"
Cohesion: 0.15
Nodes (16): adapter, main(), prisma, seedAramaClinic(), seedPlans(), seedSuperAdmin(), adapter, main() (+8 more)

### Community 54 - "Community 54"
Cohesion: 0.13
Nodes (18): ClinicSpaceOption, ClinicWorkingDaySummary, FA_DIGITS, formatJalaliKey(), getCurrentJalaliYearMonth(), getHolidayTitleForDate(), HOUR_OPTIONS, JALALI_MONTHS (+10 more)

### Community 55 - "Community 55"
Cohesion: 0.16
Nodes (16): PanelSettingsClient(), PanelSettingsClientProps, IndicatorRect, indicatorStylesByVariant, staticActiveStylesByVariant, Tabs(), TabsContext, TabsContextValue (+8 more)

### Community 56 - "Community 56"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 57 - "Community 57"
Cohesion: 0.23
Nodes (13): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), parseKavenegarJsonSafely(), pickNumberField() (+5 more)

### Community 58 - "Community 58"
Cohesion: 0.23
Nodes (13): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), parseKavenegarJsonSafely(), pickNumberField() (+5 more)

### Community 59 - "Community 59"
Cohesion: 0.22
Nodes (13): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), parseKavenegarJsonSafely(), pickNumberField() (+5 more)

### Community 60 - "Community 60"
Cohesion: 0.31
Nodes (16): ClientCombobox(), CitySelectorCity(), CitySelectorProvince(), useCitySelectorContext(), Combobox(), ComboboxClear(), ComboboxContent(), ComboboxEmpty() (+8 more)

### Community 61 - "Community 61"
Cohesion: 0.20
Nodes (16): fromMiladi(), fromParts(), fromShamsi(), approxHijriYear(), PersianHolidayEntry, persianHolidaysData, dayBounds(), getHolidayInfo() (+8 more)

### Community 62 - "Community 62"
Cohesion: 0.20
Nodes (16): accelerate(), applyPointer(), applyShocks(), compression(), createField(), createNoise(), DefaultContent(), DotField() (+8 more)

### Community 63 - "Community 63"
Cohesion: 0.14
Nodes (7): ComboboxChips(), ComboboxDirContext, ComboboxViewportContext, ComboboxVirtualizerContext, ComboboxVirtualizerHandle, ScrollArea(), ScrollBar()

### Community 64 - "Community 64"
Cohesion: 0.20
Nodes (12): getStaffsPageData(), requireStaffManagementContext(), softDeleteStaff(), toggleStaffActive(), upsertStaff(), UpsertStaffInput, metadata, StaffsPage() (+4 more)

### Community 65 - "Community 65"
Cohesion: 0.13
Nodes (14): AdminSmsFinancialStats, AdminSmsSettingsData, DEFAULT_ADMIN_SMS_TEMPLATES, KAVENEGAR_SMS_COST_WITH_TAX, KAVENEGAR_VOICE_COST_WITH_TAX, KavenegarAccountSummary, PERSIAN_LAGHV_11_RESERVED_CHARS, PERSIAN_SMS_TOTAL_CAPACITY (+6 more)

### Community 66 - "Community 66"
Cohesion: 0.13
Nodes (14): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, container_name, environment, image, ports, restart (+6 more)

### Community 67 - "Community 67"
Cohesion: 0.21
Nodes (10): toggleClinicSystemCategoryAction(), ClinicSystemMessagesPage(), dynamic, ClinicSystemCategoryDetailPage(), dynamic, ClinicSystemMessagesPage(), dynamic, DEFAULT_CLINIC_SYSTEM_CATEGORIES (+2 more)

### Community 68 - "Community 68"
Cohesion: 0.27
Nodes (11): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), parseKavenegarJsonSafely(), pickNumberField() (+3 more)

### Community 69 - "Community 69"
Cohesion: 0.23
Nodes (7): applyShadcnThemePreset(), getUserPresetStorageKey(), SHADCN_THEME_PRESETS, ShadcnThemePreset, ThemePresetsSection(), handleSelectPreset(), UserAppearanceSync()

### Community 70 - "Community 70"
Cohesion: 0.29
Nodes (11): QuickActionModal(), QuickActionModalProps, Dialog(), DialogBackdrop(), DialogClose(), DialogDirContext, DialogHeader(), DialogPopup() (+3 more)

### Community 71 - "Community 71"
Cohesion: 0.26
Nodes (11): dynamic, PageProps, SingleClinicPage(), confirmClinicPlanPaymentAction(), createPlatformModuleAction(), getPlansPageDataAction(), requireSuperAdmin(), updateClinicStaffLimitAction() (+3 more)

### Community 72 - "Community 72"
Cohesion: 0.26
Nodes (10): saveFileCompletenessConfigAction(), saveNumberingSettingsAction(), CompletenessRuleItem, CompletenessStep1Section(), handleSave(), STEP1_RULES, NumberingSettingsSection(), handleSubmit() (+2 more)

### Community 73 - "Community 73"
Cohesion: 0.26
Nodes (10): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), pickNumberField(), pickStringField() (+2 more)

### Community 74 - "Community 74"
Cohesion: 0.26
Nodes (10): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), pickNumberField(), pickStringField() (+2 more)

### Community 75 - "Community 75"
Cohesion: 0.26
Nodes (10): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), mapRawToTemplateDto(), pickNumberField(), pickStringField() (+2 more)

### Community 76 - "Community 76"
Cohesion: 0.17
Nodes (12): ClinicBrandHeader(), COLLAPSIBLE_GROUPS, hasAccessToItem(), NavCollapsibleGroups(), NavGroupItem, NavLeafItem, NavSingleItem, NavSubItem (+4 more)

### Community 77 - "Community 77"
Cohesion: 0.23
Nodes (8): applyShadcnThemePreset(), getUserPresetStorageKey(), SHADCN_THEME_PRESETS, ShadcnThemePreset, ThemePresetsSection(), handleSelectPreset(), next-themes@^0.4.6, next-themes

### Community 78 - "Community 78"
Cohesion: 0.26
Nodes (11): formatCardNumber(), formatShaba(), getIranianBankByCardNumber(), getIranianBankByShaba(), IranianBank, IranianBankId, iranianBanks, normalizeCardNumber() (+3 more)

### Community 79 - "Community 79"
Cohesion: 0.25
Nodes (10): usePickerShell(), Breakpoint, BreakpointQuery, BREAKPOINTS, getServerSnapshot(), MediaQueryInput, parseQuery(), resolveMax() (+2 more)

### Community 80 - "Community 80"
Cohesion: 0.33
Nodes (7): ClinicsPage(), dynamic, getAdminClinicsList(), ClinicListProps, ClinicsManagementList(), ClinicUser, sampleClinics

### Community 81 - "Community 81"
Cohesion: 0.49
Nodes (6): SmsPanelPage(), SmsBalanceOverview(), Alert(), AlertDescription(), AlertTitle(), alertVariants

### Community 82 - "Community 82"
Cohesion: 0.29
Nodes (7): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), syncTemplateToKavenegar(), UpsertKavenegarTemplateParams

### Community 83 - "Community 83"
Cohesion: 0.29
Nodes (7): deleteKavenegarTemplateById(), getKavenegarApiKey(), getKavenegarTemplateById(), KavenegarRemoteTemplateDto, listKavenegarTemplates(), syncTemplateToKavenegar(), UpsertKavenegarTemplateParams

### Community 84 - "Community 84"
Cohesion: 0.29
Nodes (8): TemplateFormCard(), TemplateFormCardProps, TemplateFormValues, TOKEN_SLOTS, AdminSmsTemplateItem, calculatePersianSmsBreakdown(), formatTokenPlaceholder(), KavenegarTokenSlot

### Community 85 - "Community 85"
Cohesion: 0.38
Nodes (7): applyShadcnThemePreset(), getUserPresetStorageKey(), SHADCN_THEME_PRESETS, ShadcnThemePreset, ThemePresetsSection(), handleSelectPreset(), UserAppearanceSync()

### Community 86 - "Community 86"
Cohesion: 0.24
Nodes (7): FloatAlign, FloatSide, floatStyle(), themeOf(), useFloat(), react-dom@19.2.8, react-dom

### Community 87 - "Community 87"
Cohesion: 0.44
Nodes (7): refreshClientSmsStatusesAction(), handleRefreshStatuses(), formatKavenegarDeliveryLabel(), getKavenegarApiKey(), getKavenegarSmsStatusByMessageIds(), getKavenegarSmsStatusByReceptor(), KavenegarStatusEntry

### Community 88 - "Community 88"
Cohesion: 0.31
Nodes (8): DefaultProductInput, OptionalSubServiceTimingInput, parseMinutes(), sanitizeTiming(), ServiceAttributeItem, ServiceTimingInput, upsertServiceAction(), upsertSubServiceAction()

### Community 89 - "Community 89"
Cohesion: 0.31
Nodes (8): applyFontPreferences(), FONT_SIZE_OPTIONS, FontOption, FontSettingsSection(), handleFontChange(), handleSizeChange(), FontSizeOption, PERSIAN_FONT_OPTIONS

### Community 90 - "Community 90"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, prisma, @prisma/client, @prisma/engines, sharp, unrs-resolver, workerd

### Community 91 - "Community 91"
Cohesion: 0.29
Nodes (8): KAVENEGAR_API_KEY Environment Variable, Kavenegar SMS Gateway, KAVENEGAR_VERIFY_TEMPLATE Environment Variable, OTP Flow, Phone Number Normalization, sendOTPWithKavenegar Function, toKavenegarReceptor Function, Verify Lookup Endpoint

### Community 92 - "Community 92"
Cohesion: 0.36
Nodes (7): ALL_PERMISSION_KEYS, adapter, main(), prisma, seedAramaClinic(), seedPlans(), seedSuperAdmin()

### Community 93 - "Community 93"
Cohesion: 0.25
Nodes (8): scripts, build, dev, format, lint, start, typecheck, update

### Community 94 - "Community 94"
Cohesion: 0.48
Nodes (4): ClientProfileLayout(), ClientProfileLayout(), ClientProfileShell(), ClientProfileShellProps

### Community 95 - "Community 95"
Cohesion: 0.48
Nodes (6): assignTemplateToCategoryAction(), deleteSmsCategoryAction(), requireSuperAdmin(), unassignTemplateFromCategoryAction(), upsertSmsCategoryAction(), VALID_SLOTS

### Community 96 - "Community 96"
Cohesion: 0.38
Nodes (5): applyShadcnThemePreset(), SHADCN_THEME_PRESETS, ShadcnThemePreset, ThemePresetsSection(), handleSelectPreset()

### Community 97 - "Community 97"
Cohesion: 0.38
Nodes (6): ChangeHandler, isFunction(), SetStateFn, useControllableState(), UseControllableStateParams, useUncontrolledState()

### Community 98 - "Community 98"
Cohesion: 0.53
Nodes (5): assignTemplateToCategoryAction(), deleteSmsCategoryAction(), requireSuperAdmin(), upsertSmsCategoryAction(), VALID_SLOTS

### Community 100 - "Community 100"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^10.14.0, eslint-config-next@16.4.4, eslint, eslint-config-next

### Community 101 - "Community 101"
Cohesion: 0.50
Nodes (3): AdminPlansPage(), handleSavePlan(), resetPlanForm()

### Community 102 - "Community 102"
Cohesion: 0.70
Nodes (4): deleteTemplateAction(), normalizeApprovalStatusFromKavenegar(), requireSuperAdmin(), syncTemplatesFromKavenegarAction()

### Community 103 - "Community 103"
Cohesion: 0.60
Nodes (4): deleteSmsCategoryAction(), requireSuperAdmin(), upsertSmsCategoryAction(), VALID_SLOTS

### Community 105 - "Community 105"
Cohesion: 0.50
Nodes (3): ClinicUser, PlanType, sampleClinics

### Community 106 - "Community 106"
Cohesion: 0.67
Nodes (3): main(), normalizePhone(), prisma

### Community 107 - "Community 107"
Cohesion: 0.83
Nodes (3): hashPasswordScrypt(), main(), normalizePhone()

## Knowledge Gaps
- **7 isolated node(s):** `Next.js Agent Rules`, `Next.js Template`, `shadcn/ui Component Library`, `Kavenegar SMS Gateway`, `Phone Number Normalization` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 845 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Community 7` to `Community 0`, `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 8`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 13`, `Community 15`, `Community 16`, `Community 17`, `Community 18`, `Community 19`, `Community 20`, `Community 23`, `Community 24`, `Community 25`, `Community 26`, `Community 27`, `Community 28`, `Community 29`, `Community 30`, `Community 31`, `Community 32`, `Community 34`, `Community 41`, `Community 42`, `Community 43`, `Community 44`, `Community 47`, `Community 48`, `Community 49`, `Community 50`, `Community 54`, `Community 64`, `Community 67`, `Community 71`, `Community 72`, `Community 76`, `Community 80`, `Community 87`, `Community 88`, `Community 94`, `Community 95`, `Community 98`, `Community 102`, `Community 103`?**
  _High betweenness centrality (0.154) - this node is a cross-community bridge._
- **What connects `Next.js Agent Rules`, `Next.js Template`, `shadcn/ui Component Library` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.0972461273666093 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Community 5` to `Community 0`, `Community 1`, `Community 3`, `Community 6`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 15`, `Community 16`, `Community 19`, `Community 20`, `Community 21`, `Community 22`, `Community 23`, `Community 24`, `Community 25`, `Community 26`, `Community 27`, `Community 28`, `Community 30`, `Community 31`, `Community 32`, `Community 33`, `Community 34`, `Community 35`, `Community 36`, `Community 37`, `Community 39`, `Community 40`, `Community 41`, `Community 43`, `Community 44`, `Community 45`, `Community 47`, `Community 49`, `Community 50`, `Community 54`, `Community 55`, `Community 60`, `Community 62`, `Community 63`, `Community 67`, `Community 69`, `Community 70`, `Community 72`, `Community 76`, `Community 77`, `Community 79`, `Community 80`, `Community 81`, `Community 84`, `Community 85`, `Community 86`, `Community 89`, `Community 96`, `Community 97`, `Community 99`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07469135802469136 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Community 49` to `Community 0`, `Community 1`, `Community 3`, `Community 5`, `Community 7`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 15`, `Community 16`, `Community 18`, `Community 19`, `Community 21`, `Community 22`, `Community 23`, `Community 25`, `Community 26`, `Community 28`, `Community 30`, `Community 32`, `Community 33`, `Community 34`, `Community 35`, `Community 36`, `Community 39`, `Community 40`, `Community 41`, `Community 43`, `Community 44`, `Community 45`, `Community 46`, `Community 47`, `Community 54`, `Community 60`, `Community 69`, `Community 70`, `Community 72`, `Community 77`, `Community 80`, `Community 84`, `Community 85`, `Community 96`, `Community 101`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.04229104229104229 - nodes in this community are weakly interconnected._