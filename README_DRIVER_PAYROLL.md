# Fixed monthly driver salary

Provider dashboard: Driver payroll. Configure a fixed salary for each driver, choose a month, generate the monthly record, and record cash/bKash/bank payments (partial payments supported). The driver dashboard: My salary. The driver can confirm receipt or dispute a payment. Payroll is separate from trip fares and platform commissions.

API: GET /api/providers/me/payroll?month=YYYY-MM; PATCH /api/providers/me/drivers/:driverId/salary; POST /api/providers/me/drivers/:driverId/payroll; POST /api/providers/me/drivers/:driverId/payroll/:month/payments; GET /api/drivers/me/payroll; PATCH /api/drivers/me/payroll/:payrollId/payments/:paymentId.

**Important:** These are payment records, NOT actual money transfers or independently verified bank/bKash payments. A driver's confirmation indicates acknowledgment, and disputes need manual resolution. The displayed paid total includes disputed payments. Providers must generate each monthly record themselves; no recurring automation, tax, overtime, deductions, first-month proration or actual disbursements are implemented. Once a payroll period is created, its salary amount is fixed. Existing drivers initially have a salary of zero until their provider updates it. MongoDB Atlas must support transactions (replica set) for recording payments.
