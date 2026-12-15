import 'package:evil_space/admin_api_models.dart';
import 'package:evil_space/admin_telegram_models.dart';

class AdminApi {
  Future<AdminSession> session() async => const AdminSession.signedOut();

  Future<String> register({
    required String email,
    required String password,
  }) async => _webOnly();

  Future<AdminSession> login({
    required String identifier,
    required String password,
  }) async => _webOnly();

  Future<void> logout() async {}

  Future<AdminSession> changePassword({required String password}) async => _webOnly();

  Future<CreatePresetAdminResult> createPresetAdmin({
    required String identifier,
    required String superPassword,
    String? temporaryPassword,
  }) async => _webOnly();

  Future<List<AdminAccount>> admins() async => _webOnly();

  Future<DeleteAdminResult> deleteAdmin({
    required String identifier,
    required String superPassword,
  }) async => _webOnly();

  Future<AdminTelegramStatus> telegramStatus() async => _webOnly();

  Future<AdminTelegramLink> createTelegramLink(String languageCode) async =>
      _webOnly();

  Future<void> disconnectTelegram() async => _webOnly();

  Future<AdminTelegramStatus> updateTelegramPreferences({
    required bool bookingNotifications,
    required bool purchaseNotifications,
  }) async => _webOnly();

  Future<OperationsSnapshot> operations() async => _webOnly();

  Future<IncomeReport> incomeReport({required String date, int days = 7}) async => _webOnly();

  Future<void> updateIncomeTransactionPaymentMethod({
    required String transactionType,
    required int id,
    required String paymentMethod,
  }) async => _webOnly();

  Future<void> deleteIncomeTransaction({
    required String transactionType,
    required int id,
  }) async => _webOnly();

  Future<OperationsSnapshot> updatePricing({
    required int dayPassVnd,
    required int monthPassVnd,
  }) async => _webOnly();

  Future<OperationsSnapshot> createPromotion({
    required String description,
    required String startDate,
    required String endDate,
    String? startTime,
    String? endTime,
    int? dayPassVnd,
    int? monthPassVnd,
  }) async => _webOnly();

  Future<OperationsSnapshot> setPromotionEnabled(int id, bool enabled) async =>
      _webOnly();

  Future<OperationsSnapshot> deletePromotion(int id) async => _webOnly();

  Future<OperationsSnapshot> addDayPass(String name, {required String paymentMethod}) async => _webOnly();

  Future<OperationsSnapshot> addMonthPass(String name, {required String paymentMethod}) async => _webOnly();

  Future<OperationsSnapshot> checkInMembership(int membershipId) async =>
      _webOnly();

  Future<OperationsSnapshot> acceptBooking(int id) async => _webOnly();

  Future<OperationsSnapshot> cancelBooking(int id) async => _webOnly();

  Future<OperationsSnapshot> declineBooking(int id) async => _webOnly();

  Future<OperationsSnapshot> updateCustomer(CustomerRecord customer) async =>
      _webOnly();

  Future<OperationsSnapshot> updateCustomerFields({
    required int id,
    required String name,
    required String phone,
    required String email,
    required String telegram,
    required String contactOther,
    required String notes,
  }) async => _webOnly();

  Future<OperationsSnapshot> deleteCustomer(int id) async => _webOnly();

  Future<OperationsSnapshot> addPurchase(String title) async => _webOnly();

  Future<OperationsSnapshot> markPurchaseBought(int id) async => _webOnly();

  Never _webOnly() {
    throw const AdminApiException(
      'Admin access is available from the deployed web app.',
    );
  }
}
