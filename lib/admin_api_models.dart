class AdminSession {
  const AdminSession({
    required this.authenticated,
    this.email,
    this.mustChangePassword = false,
  });

  const AdminSession.signedOut()
      : authenticated = false,
        email = null,
        mustChangePassword = false;

  final bool authenticated;
  final String? email;
  final bool mustChangePassword;

  factory AdminSession.fromJson(Map<String, dynamic> json) {
    return AdminSession(
      authenticated: json['authenticated'] == true,
      email: json['login']?.toString() ?? json['email']?.toString(),
      mustChangePassword: json['mustChangePassword'] == true,
    );
  }
}

class AdminAccount {
  const AdminAccount({
    required this.email,
    required this.status,
    required this.createdAt,
    this.approvedAt,
    this.mustChangePassword = false,
    this.createdByEmail,
  });

  final String email;
  final String status;
  final int createdAt;
  final int? approvedAt;
  final bool mustChangePassword;
  final String? createdByEmail;

  factory AdminAccount.fromJson(Map<String, dynamic> json) {
    return AdminAccount(
      email: json['login']?.toString() ?? json['email']?.toString() ?? '',
      status: json['status']?.toString() ?? 'unknown',
      createdAt: _asInt(json['created_at']) ?? 0,
      approvedAt: _asInt(json['approved_at']),
      mustChangePassword: _asInt(json['must_change_password']) == 1,
      createdByEmail: json['created_by_email']?.toString(),
    );
  }
}

class CreatePresetAdminResult {
  const CreatePresetAdminResult({
    required this.email,
    required this.temporaryPassword,
  });

  final String email;
  final String temporaryPassword;

  factory CreatePresetAdminResult.fromJson(Map<String, dynamic> json) {
    return CreatePresetAdminResult(
      email: json['login']?.toString() ?? json['email']?.toString() ?? '',
      temporaryPassword: json['temporaryPassword']?.toString() ?? '',
    );
  }
}

class DeleteAdminResult {
  const DeleteAdminResult({required this.email, required this.deletedSelf});

  final String email;
  final bool deletedSelf;

  factory DeleteAdminResult.fromJson(Map<String, dynamic> json) {
    return DeleteAdminResult(
      email: json['login']?.toString() ?? json['email']?.toString() ?? '',
      deletedSelf: json['deletedSelf'] == true,
    );
  }
}

class VisitRecord {
  const VisitRecord({
    required this.id,
    required this.name,
    required this.kind,
    required this.amount,
    required this.createdAt,
    this.customerId,
  });

  final int id;
  final String name;
  final String kind;
  final int amount;
  final int createdAt;
  final int? customerId;

  factory VisitRecord.fromJson(Map<String, dynamic> json) {
    return VisitRecord(
      id: _asInt(json['id']) ?? 0,
      name: json['name']?.toString() ?? '',
      kind: json['kind']?.toString() ?? 'day',
      amount: _asInt(json['amount']) ?? 0,
      createdAt: _asInt(json['created_at']) ?? 0,
      customerId: _asInt(json['customer_id']),
    );
  }
}

class MembershipRecord {
  const MembershipRecord({
    required this.id,
    required this.name,
    required this.startsAt,
    required this.expiresAt,
    this.customerId,
  });

  final int id;
  final String name;
  final int startsAt;
  final int expiresAt;
  final int? customerId;

  factory MembershipRecord.fromJson(Map<String, dynamic> json) {
    return MembershipRecord(
      id: _asInt(json['id']) ?? 0,
      name: json['name']?.toString() ?? '',
      startsAt: _asInt(json['starts_at']) ?? 0,
      expiresAt: _asInt(json['expires_at']) ?? 0,
      customerId: _asInt(json['customer_id']),
    );
  }
}

class BookingRequestRecord {
  const BookingRequestRecord({
    required this.id,
    required this.name,
    required this.contactType,
    required this.contactValue,
    required this.createdAt,
    required this.status,
    required this.serviceDay,
    required this.amountVnd,
    this.handledAt,
    this.handledByEmail,
  });

  final int id;
  final String name;
  final String contactType;
  final String contactValue;
  final int createdAt;
  final String status;
  final int serviceDay;
  final int amountVnd;
  final int? handledAt;
  final String? handledByEmail;

  bool get accepted => status == 'accepted';

  factory BookingRequestRecord.fromJson(Map<String, dynamic> json) {
    return BookingRequestRecord(
      id: _asInt(json['id']) ?? 0,
      name: json['name']?.toString() ?? '',
      contactType: json['contact_type']?.toString() ?? '',
      contactValue: json['contact_value']?.toString() ?? '',
      createdAt: _asInt(json['created_at']) ?? 0,
      status: json['status']?.toString() ?? 'new',
      serviceDay: _asInt(json['service_day']) ?? 0,
      amountVnd: _asInt(json['amount_vnd']) ?? 200000,
      handledAt: _asInt(json['handled_at']),
      handledByEmail: json['handled_by_email']?.toString(),
    );
  }
}

class CustomerRecord {
  const CustomerRecord({
    required this.id,
    required this.name,
    required this.phone,
    required this.email,
    required this.telegram,
    required this.contactOther,
    required this.notes,
    required this.createdAt,
    this.activeUntil,
  });

  final int id;
  final String name;
  final String phone;
  final String email;
  final String telegram;
  final String contactOther;
  final String notes;
  final int createdAt;
  final int? activeUntil;

  bool get hasActiveMembership => activeUntil != null && activeUntil! > 0;

  factory CustomerRecord.fromJson(Map<String, dynamic> json) {
    return CustomerRecord(
      id: _asInt(json['id']) ?? 0,
      name: json['name']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      email: json['login']?.toString() ?? json['email']?.toString() ?? '',
      telegram: json['telegram']?.toString() ?? '',
      contactOther: json['contact_other']?.toString() ?? '',
      notes: json['notes']?.toString() ?? '',
      createdAt: _asInt(json['created_at']) ?? 0,
      activeUntil: _asInt(json['active_until']),
    );
  }
}

class PurchaseRequestRecord {
  const PurchaseRequestRecord({
    required this.id,
    required this.title,
    required this.status,
    required this.createdAt,
    this.boughtAt,
  });

  final int id;
  final String title;
  final String status;
  final int createdAt;
  final int? boughtAt;

  factory PurchaseRequestRecord.fromJson(Map<String, dynamic> json) {
    return PurchaseRequestRecord(
      id: _asInt(json['id']) ?? 0,
      title: json['title']?.toString() ?? '',
      status: json['status']?.toString() ?? 'needed',
      createdAt: _asInt(json['created_at']) ?? 0,
      boughtAt: _asInt(json['bought_at']),
    );
  }
}

class IncomeSummary {
  const IncomeSummary({
    required this.today,
    required this.sevenDays,
    required this.thirtyDays,
    required this.all,
  });

  final int today;
  final int sevenDays;
  final int thirtyDays;
  final int all;

  factory IncomeSummary.fromJson(Map<String, dynamic> json) {
    return IncomeSummary(
      today: _asInt(json['today']) ?? 0,
      sevenDays: _asInt(json['seven_days']) ?? 0,
      thirtyDays: _asInt(json['thirty_days']) ?? 0,
      all: _asInt(json['all']) ?? 0,
    );
  }
}

class MenuSaleItemRecord {
  const MenuSaleItemRecord({
    required this.itemName,
    required this.quantity,
    required this.unitPriceVnd,
    required this.lineTotalVnd,
    this.selectionSummary,
  });

  final String itemName;
  final int quantity;
  final int unitPriceVnd;
  final int lineTotalVnd;
  final String? selectionSummary;

  factory MenuSaleItemRecord.fromJson(Map<String, dynamic> json) {
    final summary = json['selection_summary']?.toString().trim();
    return MenuSaleItemRecord(
      itemName: json['item_name']?.toString() ?? '',
      quantity: _asInt(json['quantity']) ?? 0,
      unitPriceVnd: _asInt(json['unit_price_vnd']) ?? 0,
      lineTotalVnd: _asInt(json['line_total_vnd']) ?? 0,
      selectionSummary: summary == null || summary.isEmpty ? null : summary,
    );
  }
}

class MenuSaleRecord {
  const MenuSaleRecord({
    required this.id,
    required this.orderCode,
    required this.itemName,
    required this.amountVnd,
    required this.originalAmountVnd,
    required this.promoDiscountVnd,
    required this.paymentMessage,
    required this.createdAt,
    required this.items,
    this.paidAt,
    this.paidByEmail,
    this.promoName,
    this.customerName,
    this.paymentMethod = 'unknown',
  });

  final int id;
  final String orderCode;
  final String itemName;
  final int amountVnd;
  final int originalAmountVnd;
  final int promoDiscountVnd;
  final String paymentMessage;
  final int createdAt;
  final int? paidAt;
  final String? paidByEmail;
  final String? promoName;
  final String? customerName;
  final String paymentMethod;
  final List<MenuSaleItemRecord> items;

  factory MenuSaleRecord.fromJson(Map<String, dynamic> json) {
    String? optionalText(String key) {
      final value = json[key]?.toString().trim();
      return value == null || value.isEmpty ? null : value;
    }

    final amount = _asInt(json['amount_vnd']) ?? 0;
    return MenuSaleRecord(
      id: _asInt(json['id']) ?? 0,
      orderCode: json['order_code']?.toString() ?? '',
      itemName: json['item_name']?.toString() ?? '',
      amountVnd: amount,
      originalAmountVnd: _asInt(json['original_amount_vnd']) ?? amount,
      promoDiscountVnd: _asInt(json['promo_discount_vnd']) ?? 0,
      paymentMessage: json['payment_message']?.toString() ?? '',
      createdAt: _asInt(json['created_at']) ?? 0,
      paidAt: _asInt(json['paid_at']),
      paidByEmail: optionalText('paid_by_email'),
      promoName: optionalText('promo_name'),
      customerName: optionalText('customer_name'),
      paymentMethod: json['payment_method']?.toString() ?? 'unknown',
      items: _listOf(json['items'], MenuSaleItemRecord.fromJson),
    );
  }
}

class IncomeTransactionRecord {
  const IncomeTransactionRecord({
    required this.id,
    required this.transactionType,
    required this.title,
    required this.category,
    required this.amountVnd,
    required this.occurredAt,
    required this.paymentMethod,
    required this.promoDiscountVnd,
    required this.items,
    this.employeeEmail,
    this.paymentReference,
    this.orderCode,
    this.customerName,
  });

  final int id;
  final String transactionType;
  final String title;
  final String category;
  final int amountVnd;
  final int occurredAt;
  final String paymentMethod;
  final int promoDiscountVnd;
  final String? employeeEmail;
  final String? paymentReference;
  final String? orderCode;
  final String? customerName;
  final List<MenuSaleItemRecord> items;

  factory IncomeTransactionRecord.fromJson(Map<String, dynamic> json) {
    String? optionalText(String key) {
      final value = json[key]?.toString().trim();
      return value == null || value.isEmpty ? null : value;
    }

    return IncomeTransactionRecord(
      id: _asInt(json['id']) ?? 0,
      transactionType: json['transaction_type']?.toString() ?? 'visit',
      title: json['title']?.toString() ?? '',
      category: json['category']?.toString() ?? '',
      amountVnd: _asInt(json['amount_vnd']) ?? 0,
      occurredAt: _asInt(json['occurred_at']) ?? 0,
      paymentMethod: json['payment_method']?.toString() ?? 'unknown',
      promoDiscountVnd: _asInt(json['promo_discount_vnd']) ?? 0,
      employeeEmail: optionalText('employee_email'),
      paymentReference: optionalText('payment_reference'),
      orderCode: optionalText('order_code'),
      customerName: optionalText('customer_name'),
      items: _listOf(json['items'], MenuSaleItemRecord.fromJson),
    );
  }
}

class IncomeTrendPoint {
  const IncomeTrendPoint({
    required this.date,
    required this.revenue,
    required this.transactionCount,
    required this.cash,
    required this.qr,
  });

  final String date;
  final int revenue;
  final int transactionCount;
  final int cash;
  final int qr;

  factory IncomeTrendPoint.fromJson(Map<String, dynamic> json) {
    return IncomeTrendPoint(
      date: json['date']?.toString() ?? '',
      revenue: _asInt(json['revenue']) ?? 0,
      transactionCount: _asInt(json['transaction_count']) ?? 0,
      cash: _asInt(json['cash']) ?? 0,
      qr: _asInt(json['qr']) ?? 0,
    );
  }
}

class FreeDrinkRecord {
  FreeDrinkRecord.fromJson(Map<String, dynamic> json)
      : name = json['item_name']?.toString() ?? '',
        size = json['selection_summary']?.toString() ?? '',
        quantity = _asInt(json['quantity']) ?? 0,
        menuValue = _asInt(json['menu_value_vnd']) ?? 0,
        recordedBy = json['recorded_by']?.toString() ?? '',
        occurredAt = _asInt(json['occurred_at']) ?? 0;

  final String name;
  final String size;
  final int quantity;
  final int menuValue;
  final String recordedBy;
  final int occurredAt;
}

class IncomeReport {
  const IncomeReport({
    required this.date,
    required this.days,
    required this.total,
    required this.transactionCount,
    required this.cash,
    required this.qr,
    required this.unknown,
    required this.transactionsTruncated,
    required this.transactions,
    required this.trend,
    this.freeDrinkCount = 0,
    this.freeDrinkValue = 0,
    this.periodFreeDrinkCount = 0,
    this.periodFreeDrinkValue = 0,
    this.freeDrinks = const [],
  });

  final String date;
  final int days;
  final int total;
  final int transactionCount;
  final int cash;
  final int qr;
  final int unknown;
  final bool transactionsTruncated;
  final List<IncomeTransactionRecord> transactions;
  final List<IncomeTrendPoint> trend;
  final int freeDrinkCount;
  final int freeDrinkValue;
  final int periodFreeDrinkCount;
  final int periodFreeDrinkValue;
  final List<FreeDrinkRecord> freeDrinks;

  factory IncomeReport.fromJson(Map<String, dynamic> json) {
    return IncomeReport(
      date: json['date']?.toString() ?? '',
      days: _asInt(json['days']) ?? 7,
      total: _asInt(json['total']) ?? 0,
      transactionCount: _asInt(json['transaction_count']) ?? 0,
      cash: _asInt(json['cash']) ?? 0,
      qr: _asInt(json['qr']) ?? 0,
      unknown: _asInt(json['unknown']) ?? 0,
      transactionsTruncated: json['transactions_truncated'] == true,
      transactions: _listOf(json['transactions'], IncomeTransactionRecord.fromJson),
      trend: _listOf(json['trend'], IncomeTrendPoint.fromJson),
      freeDrinkCount: _asInt(json['free_drink_count']) ?? 0,
      freeDrinkValue: _asInt(json['free_drink_value_vnd']) ?? 0,
      periodFreeDrinkCount: _asInt(json['period_free_drink_count']) ?? 0,
      periodFreeDrinkValue: _asInt(json['period_free_drink_value_vnd']) ?? 0,
      freeDrinks: _listOf(json['free_drinks'], FreeDrinkRecord.fromJson),
    );
  }
}

class PricingConfig {
  const PricingConfig({
    required this.dayPassVnd,
    required this.monthPassVnd,
    required this.currentDayPassVnd,
    required this.currentMonthPassVnd,
    required this.activePromoId,
    required this.activePromoDescription,
  });

  static const defaults = PricingConfig(
    dayPassVnd: 200000,
    monthPassVnd: 2500000,
    currentDayPassVnd: 200000,
    currentMonthPassVnd: 2500000,
    activePromoId: 0,
    activePromoDescription: '',
  );

  final int dayPassVnd;
  final int monthPassVnd;
  final int currentDayPassVnd;
  final int currentMonthPassVnd;
  final int activePromoId;
  final String activePromoDescription;

  factory PricingConfig.fromJson(Map<String, dynamic> json) {
    return PricingConfig(
      dayPassVnd: _asInt(json['day_pass_vnd']) ?? 200000,
      monthPassVnd: _asInt(json['month_pass_vnd']) ?? 2500000,
      currentDayPassVnd: _asInt(json['current_day_pass_vnd']) ?? 200000,
      currentMonthPassVnd: _asInt(json['current_month_pass_vnd']) ?? 2500000,
      activePromoId: _asInt(json['active_promo_id']) ?? 0,
      activePromoDescription:
          json['active_promo_description']?.toString() ?? '',
    );
  }
}

class PromotionRecord {
  const PromotionRecord({
    required this.id,
    required this.description,
    required this.startDay,
    required this.endDay,
    required this.enabled,
    required this.createdAt,
    required this.createdByEmail,
    this.startMinute,
    this.endMinute,
    this.dayPassVnd,
    this.monthPassVnd,
  });

  final int id;
  final String description;
  final int startDay;
  final int endDay;
  final int? startMinute;
  final int? endMinute;
  final int? dayPassVnd;
  final int? monthPassVnd;
  final bool enabled;
  final int createdAt;
  final String createdByEmail;

  bool get hasTimeWindow => startMinute != null && endMinute != null;

  factory PromotionRecord.fromJson(Map<String, dynamic> json) {
    return PromotionRecord(
      id: _asInt(json['id']) ?? 0,
      description: json['description']?.toString() ?? '',
      startDay: _asInt(json['start_day']) ?? 0,
      endDay: _asInt(json['end_day']) ?? 0,
      startMinute: _asInt(json['start_minute']),
      endMinute: _asInt(json['end_minute']),
      dayPassVnd: _asInt(json['day_pass_vnd']),
      monthPassVnd: _asInt(json['month_pass_vnd']),
      enabled: (_asInt(json['enabled']) ?? 0) == 1,
      createdAt: _asInt(json['created_at']) ?? 0,
      createdByEmail: json['created_by_email']?.toString() ?? '',
    );
  }
}

class OperationsSnapshot {
  const OperationsSnapshot({
    required this.todayVisits,
    required this.activeMemberships,
    required this.bookingRequests,
    required this.customers,
    required this.toBuy,
    required this.purchaseHistory,
    required this.pricing,
    required this.promotions,
    required this.income,
    this.menuSales = const [],
  });

  final List<VisitRecord> todayVisits;
  final List<MembershipRecord> activeMemberships;
  final List<BookingRequestRecord> bookingRequests;
  final List<CustomerRecord> customers;
  final List<PurchaseRequestRecord> toBuy;
  final List<PurchaseRequestRecord> purchaseHistory;
  final PricingConfig pricing;
  final List<PromotionRecord> promotions;
  final IncomeSummary income;
  final List<MenuSaleRecord> menuSales;

  factory OperationsSnapshot.fromJson(Map<String, dynamic> json) {
    return OperationsSnapshot(
      todayVisits: _listOf(json['today_visits'], VisitRecord.fromJson),
      activeMemberships: _listOf(
        json['active_memberships'],
        MembershipRecord.fromJson,
      ),
      bookingRequests: _listOf(
        json['booking_requests'],
        BookingRequestRecord.fromJson,
      ),
      customers: _listOf(json['customers'], CustomerRecord.fromJson),
      toBuy: _listOf(json['to_buy'], PurchaseRequestRecord.fromJson),
      purchaseHistory: _listOf(
        json['purchase_history'],
        PurchaseRequestRecord.fromJson,
      ),
      pricing: PricingConfig.fromJson(_map(json['pricing'])),
      promotions: _listOf(json['promotions'], PromotionRecord.fromJson),
      income: IncomeSummary.fromJson(_map(json['income'])),
      menuSales: _listOf(json['menu_sales'], MenuSaleRecord.fromJson),
    );
  }
}

Map<String, dynamic> _map(Object? value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) return Map<String, dynamic>.from(value);
  return const {};
}

List<T> _listOf<T>(Object? value, T Function(Map<String, dynamic>) parser) {
  if (value is! List) return const [];
  return value
      .whereType<Map>()
      .map((item) => parser(Map<String, dynamic>.from(item)))
      .toList(growable: false);
}

int? _asInt(Object? value) {
  if (value is int) return value;
  return int.tryParse(value?.toString() ?? '');
}

class AdminApiException implements Exception {
  const AdminApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}
