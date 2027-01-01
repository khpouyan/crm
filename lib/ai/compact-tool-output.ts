// lib/ai/compact-tool-output.ts
// فشرده‌سازی ایمن خروجی ابزارها پیش از بازگشت به مدل LLM (بدون اثر روی draftAction رابط کاربری)

type AnyRecord = Record<string, unknown>;

function isRecord(val: unknown): val is AnyRecord {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function stripEmptyFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripEmptyFields);
  }
  if (!isRecord(value)) return value;

  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === null || v === undefined || v === "") continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      out[k] = v.map(stripEmptyFields);
    } else if (isRecord(v)) {
      const cleaned = stripEmptyFields(v);
      if (isRecord(cleaned) && Object.keys(cleaned).length > 0) {
        out[k] = cleaned;
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * کوتاه‌سازی و حذف فیلدهای زائد از خروجی هر ابزار برای کاهش توکن مرحله دوم LLM
 */
export function compactToolResult(toolName: string, data: unknown): unknown {
  if (!isRecord(data) || "error" in data) {
    return data;
  }

  switch (toolName) {
    case "search_clients": {
      const list = Array.isArray(data.clients) ? data.clients : [];
      return {
        clients: list.map((raw) => {
          if (!isRecord(raw)) return raw;
          const out: AnyRecord = {
            fullName: raw.fullName,
            phone: raw.phone,
            fileNumber: raw.fileNumber,
            services: raw.totalServices,
            appointments: raw.totalAppointments,
          };
          if (Number(raw.walletBalanceToman) > 0) {
            out.walletToman = raw.walletBalanceToman;
          }
          if (Number(raw.matchConfidence) < 100) {
            out.confidence = raw.matchConfidence;
          }
          return stripEmptyFields(out);
        }),
      };
    }

    case "get_staff_commission_report": {
      const totals = isRecord(data.totals) ? data.totals : {};
      const byStaff = Array.isArray(data.byStaff) ? data.byStaff : [];
      const recentRows = Array.isArray(data.recentRows) ? data.recentRows : [];
      const compactTotals: AnyRecord = {
        servicesCount: totals.servicesCount,
        serviceGrandTotalToman: totals.serviceGrandTotalToman,
        staffGrandTotalToman: totals.staffGrandTotalToman,
        clinicTotalToman: totals.clinicTotalToman,
      };
      for (const k of [
        "totalPurchaseCostToman",
        "therapistTotalToman",
        "assistantTotalToman",
        "referrerTotalToman",
      ] as const) {
        if (Number(totals[k]) > 0) compactTotals[k] = totals[k];
      }
      return stripEmptyFields({
        filters: data.filters,
        totals: compactTotals,
        selectedStaffSummary: data.selectedStaffSummary,
        byStaff: byStaff.slice(0, 15),
        servicesWithoutMatchedRule: data.servicesWithoutMatchedRule,
        note: data.note,
        recentRows: recentRows.slice(0, 8),
      });
    }

    case "list_clinic_services": {
      const services = Array.isArray(data.services) ? data.services : [];
      return stripEmptyFields({
        totalServicesCount: data.totalServicesCount,
        matchedCount: data.matchedCount,
        services: services.slice(0, 15),
      });
    }

    case "search_appointments": {
      const list = Array.isArray(data.appointments) ? data.appointments : [];
      return stripEmptyFields({
        rangeLabel: data.rangeLabel,
        count: data.count,
        appointments: list.slice(0, 15),
      });
    }

    case "get_available_appointment_slots": {
      const slots = Array.isArray(data.slots) ? data.slots : [];
      return stripEmptyFields({
        dateJalali: data.dateJalali,
        service: data.service,
        therapist: data.therapist,
        space: data.space,
        availableCount: data.availableCount,
        slots: slots.slice(0, 15),
        blockingReasons: data.blockingReasons,
        eligibleTherapists: data.eligibleTherapists,
      });
    }

    case "search_inventory_products": {
      const list = Array.isArray(data.products) ? data.products : [];
      const maxItems = 15;
      return stripEmptyFields({
        totalClinicProducts: data.totalClinicProducts,
        matchedCount: data.matchedCount,
        ...(list.length > maxItems ? { omittedCount: list.length - maxItems } : {}),
        products: list.slice(0, maxItems).map((raw) => {
          if (!isRecord(raw)) return raw;
          const hasPkg =
            Boolean(raw.packageUnit) && Number(raw.unitsPerPackage) > 1;
          return stripEmptyFields({
            name: raw.name,
            code: raw.code,
            stock: raw.totalStock,
            unit: raw.unit,
            status: raw.status,
            alertThreshold: raw.alertThreshold,
            ...(hasPkg
              ? {
                  packageUnit: raw.packageUnit,
                  unitsPerPackage: raw.unitsPerPackage,
                  fullPackages: raw.fullPackages,
                }
              : {}),
            ...(Number(raw.unsettledDeficit) > 0
              ? { unsettledDeficit: raw.unsettledDeficit }
              : {}),
            nearestExp: raw.nearestExpirationJalali,
          });
        }),
      });
    }

    case "get_low_stock_products": {
      const list = Array.isArray(data.products) ? data.products : [];
      const maxItems = 20;
      return stripEmptyFields({
        filter: data.filter,
        outOfStockCount: data.outOfStockCount,
        lowOnlyCount: data.lowOnlyCount,
        totalFlaggedCount: data.totalFlaggedCount,
        ...(list.length > maxItems ? { omittedCount: list.length - maxItems } : {}),
        products: list.slice(0, maxItems).map((raw) => {
          if (!isRecord(raw)) return raw;
          return stripEmptyFields({
            name: raw.name,
            code: raw.code,
            stock: raw.currentStock,
            unit: raw.unit,
            alertThreshold: raw.alertThreshold,
            status: raw.status,
            ...(Number(raw.unsettledDeficit) > 0
              ? { unsettledDeficit: raw.unsettledDeficit }
              : {}),
          });
        }),
      });
    }

    case "get_inventory_sales_report": {
      const rows = Array.isArray(data.recentRows) ? data.recentRows : [];
      const maxRows = 10;
      return stripEmptyFields({
        filters: data.filters,
        summary: data.summary,
        ...(rows.length > maxRows ? { omittedRows: rows.length - maxRows } : {}),
        recentRows: rows.slice(0, maxRows).map((raw) => {
          if (!isRecord(raw)) return raw;
          const isSale = raw.type === "فروش کالا";
          return stripEmptyFields({
            date: raw.dateJalali,
            source: raw.source,
            label: raw.sourceLabel,
            client: raw.clientName,
            product: raw.productName,
            qty: raw.quantity,
            unit: raw.unit,
            type: raw.type,
            costToman: raw.totalCostToman,
            ...(isSale
              ? {
                  revenueToman: raw.totalRevenueToman,
                  profitToman: raw.netProfitToman,
                }
              : {}),
            staff: raw.staffName !== "—" ? raw.staffName : undefined,
          });
        }),
      });
    }

    case "get_inventory_service_usage": {
      const totals = Array.isArray(data.totalsByProduct)
        ? data.totalsByProduct
        : [];
      const recent = Array.isArray(data.recentUsages) ? data.recentUsages : [];
      return stripEmptyFields({
        daysBack: data.daysBack,
        totalUsagesCount: data.totalUsagesCount,
        totalsByProduct: totals.slice(0, 15),
        recentUsages: recent.slice(0, 10).map((raw) => {
          if (!isRecord(raw)) return raw;
          return stripEmptyFields({
            date: raw.dateJalali,
            product: raw.productName,
            qty: raw.quantity,
            unit: raw.unit,
            service: raw.service,
            client: raw.clientName,
            therapist: raw.therapist !== "—" ? raw.therapist : undefined,
          });
        }),
      });
    }

    case "prepare_create_service": {
      const services = Array.isArray(data.services) ? data.services : [];
      const payments = Array.isArray(data.payments) ? data.payments : [];
      const out: AnyRecord = {
        status: data.status,
        validationError: data.validationError,
        client: data.matchedClient,
        services: services.map((s) => {
          if (!isRecord(s)) return s;
          const cons = Array.isArray(s.consumables) ? s.consumables : [];
          return stripEmptyFields({
            service: s.service,
            priceToman: s.priceToman,
            therapist: s.therapist,
            ...(cons.length > 0
              ? {
                  consumables: cons.map((c) => {
                    if (!isRecord(c)) return c;
                    return stripEmptyFields({
                      name: c.name,
                      qty: c.quantity,
                      unit: c.unit,
                      source: c.source,
                      ...(Number(c.sellingPriceToman) > 0
                        ? { sellToman: c.sellingPriceToman }
                        : {}),
                      ...(c.lowStock ? { lowStock: true } : {}),
                    });
                  }),
                }
              : {}),
          });
        }),
        servicesSumToman: data.servicesSumToman,
        invoiceFinalTotalToman: data.invoiceFinalTotalToman,
        paidSumToman: data.paidSumToman,
      };

      const optionalPositiveKeys = [
        "consumablesSellSumToman",
        "discountAmountToman",
        "extraChargeAmountToman",
        "depositAmountToman",
        "creditFeeTotalToman",
        "remainingToman",
      ] as const;

      for (const key of optionalPositiveKeys) {
        if (Number(data[key]) > 0) {
          out[key] = data[key];
        }
      }

      if (payments.length > 0) {
        out.payments = payments.map((p) => {
          if (!isRecord(p)) return p;
          return stripEmptyFields({
            method: p.paymentMethod,
            amount: p.amount,
            terminal: p.terminalName,
            creditProvider: p.creditProviderTitle,
            ...(Number(p.creditClientFee) > 0
              ? { creditFee: p.creditClientFee }
              : {}),
          });
        });
      }

      return stripEmptyFields(out);
    }

    default:
      return stripEmptyFields(data);
  }
}
