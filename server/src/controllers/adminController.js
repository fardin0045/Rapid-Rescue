import mongoose from 'mongoose';
import { z } from 'zod';
import {
  User,
  Provider,
  Driver,
  Ambulance,
  Emergency,
  Assignment,
  Invoice,
  Payment,
  ProviderLedger,
  PlatformFarePolicy,
  AdminAuditLog,
} from '../models/index.js';
import { check } from '../services/domain.js';
import { ledgerView } from '../services/settlementService.js';
import { notifyUser } from '../sockets/realtime.js';
import {
  isValidTaka,
  calculateCommissionTaka,
  takaToUnits,
  unitsToTaka,
} from '../services/takaMath.js';

const statusSchema = z
  .object({ status: z.enum(['pending', 'approved', 'suspended']) })
  .strict();
const moneyTaka = z
  .number()
  .min(0)
  .max(1_000_000)
  .refine(isValidTaka, 'Enter a valid amount in Taka (up to 2 decimal places)');
const pricingSchema = z
  .object({
    baseFareTaka: moneyTaka,
    perKmTaka: moneyTaka,
    minimumFareTaka: moneyTaka,
    waitingPerMinuteTaka: moneyTaka.default(0),
    commissionRateBps: z.number().int().min(0).max(10000),
  })
  .strict();
const issueInvoiceSchema = z
  .object({
    amountTaka: z
      .number()
      .positive()
      .max(1_000_000)
      .refine(
        isValidTaka,
        'Enter a valid amount in Taka (up to 2 decimal places)',
      ),
    note: z
      .string()
      .trim()
      .max(500)
      .default('Fare reviewed and issued by RapidRescue administration.'),
  })
  .strict();
const settlementSchema = z
  .object({
    reference: z.string().trim().min(2).max(120),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

async function audit(req, action, targetType, targetId, details = {}) {
  await AdminAuditLog.create({
    adminId: req.user._id,
    action,
    targetType,
    targetId: String(targetId),
    details,
    ipAddress: String(req.ip || '').slice(0, 80),
  });
}

export async function getOverview(req, res, next) {
  try {
    const [
      users,
      reporters,
      providers,
      pendingProviders,
      drivers,
      pendingDrivers,
      ambulances,
      activeEmergencies,
      completedTrips,
      invoices,
      paidAgg,
      openLedger,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'reporter' }),
      Provider.countDocuments(),
      Provider.countDocuments({ status: 'pending' }),
      Driver.countDocuments(),
      Driver.countDocuments({ approval: 'pending' }),
      Ambulance.countDocuments(),
      Emergency.countDocuments({
        state: {
          $in: [
            'CREATED',
            'SEARCHING',
            'OFFERED',
            'ASSIGNED',
            'EN_ROUTE',
            'ARRIVED',
            'TRANSPORTING',
          ],
        },
      }),
      Assignment.countDocuments({ status: 'COMPLETED' }),
      Invoice.countDocuments(),
      Invoice.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        {
          $group: {
            _id: null,
            grossTaka: { $sum: '$finalTotalTaka' },
            commissionTaka: { $sum: '$platformCommissionTaka' },
            providerNetTaka: { $sum: '$providerNetTaka' },
          },
        },
      ]),
      ProviderLedger.countDocuments({ settlementStatus: 'OPEN' }),
    ]);
    res.json({
      users,
      reporters,
      providers,
      pendingProviders,
      drivers,
      pendingDrivers,
      ambulances,
      activeEmergencies,
      completedTrips,
      invoices,
      openLedger,
      paid: paidAgg[0] || {
        grossTaka: 0,
        commissionTaka: 0,
        providerNetTaka: 0,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listProviders(req, res, next) {
  try {
    const rows = await Provider.find()
      .sort({ createdAt: -1 })
      .limit(300)
      .populate('ownerUserId', 'name email active')
      .lean();
    res.json(
      rows.map((p) => ({
        _id: p._id,
        name: p.name,
        status: p.status,
        district: p.district || '',
        contact: p.contact || '',
        createdAt: p.createdAt,
        owner: p.ownerUserId
          ? {
              _id: p.ownerUserId._id,
              name: p.ownerUserId.name,
              email: p.ownerUserId.email,
              active: p.ownerUserId.active,
            }
          : null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function updateProviderStatus(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.providerId),
      400,
      'Invalid provider ID',
    );
    const { status } = statusSchema.parse(req.body);
    const provider = await Provider.findByIdAndUpdate(
      req.params.providerId,
      { $set: { status } },
      { new: true },
    );
    check(provider, 404, 'Provider not found');
    if (status !== 'approved') {
      const drivers = await Driver.find({ providerId: provider._id })
        .select('userId')
        .lean();
      await Driver.updateMany(
        { providerId: provider._id },
        { $set: { availability: 'offline' } },
      );
      drivers.forEach((d) => notifyUser(d.userId, 'dispatch:changed'));
    }
    await audit(req, 'PROVIDER_STATUS_CHANGED', 'Provider', provider._id, {
      status,
    });
    res.json({
      ok: true,
      provider: {
        _id: provider._id,
        name: provider.name,
        status: provider.status,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listDrivers(req, res, next) {
  try {
    const rows = await Driver.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('userId', 'name email active')
      .populate('providerId', 'name status')
      .populate('ambulanceId', 'vehicleCode type serviceStatus')
      .lean();
    res.json(
      rows.map((d) => ({
        _id: d._id,
        name: d.name,
        phone: d.phone || '',
        licenseNumber: d.licenseNumber || '',
        approval: d.approval,
        availability: d.availability,
        createdAt: d.createdAt,
        user: d.userId
          ? {
              _id: d.userId._id,
              email: d.userId.email,
              active: d.userId.active,
            }
          : null,
        provider: d.providerId
          ? {
              _id: d.providerId._id,
              name: d.providerId.name,
              status: d.providerId.status,
            }
          : null,
        ambulance: d.ambulanceId
          ? {
              _id: d.ambulanceId._id,
              vehicleCode: d.ambulanceId.vehicleCode,
              type: d.ambulanceId.type,
              serviceStatus: d.ambulanceId.serviceStatus,
            }
          : null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function updateDriverStatus(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.driverId),
      400,
      'Invalid driver ID',
    );
    const { status } = statusSchema.parse(req.body);
    const driver = await Driver.findById(req.params.driverId).populate(
      'providerId',
      'status',
    );
    check(driver, 404, 'Driver not found');
    if (status === 'approved')
      check(
        driver.providerId?.status === 'approved',
        409,
        'Approve the provider before approving its drivers',
      );
    if (status !== 'approved')
      check(
        !driver.activeAssignmentId,
        409,
        'A driver with an active trip cannot be suspended',
      );
    driver.approval = status;
    if (status !== 'approved') driver.availability = 'offline';
    await driver.save();
    await audit(req, 'DRIVER_APPROVAL_CHANGED', 'Driver', driver._id, {
      status,
    });
    notifyUser(driver.userId, 'dispatch:changed');
    res.json({ ok: true, driverId: driver._id, approval: driver.approval });
  } catch (error) {
    next(error);
  }
}

export async function listAmbulances(req, res, next) {
  try {
    const rows = await Ambulance.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('providerId', 'name status')
      .lean();
    const drivers = await Driver.find({
      ambulanceId: { $in: rows.map((row) => row._id) },
    })
      .select('ambulanceId name approval availability')
      .lean();
    const byAmbulance = new Map(
      drivers.map((driver) => [String(driver.ambulanceId), driver]),
    );
    res.json(
      rows.map((vehicle) => {
        const driver = byAmbulance.get(String(vehicle._id));
        return {
          _id: vehicle._id,
          vehicleCode: vehicle.vehicleCode,
          type: vehicle.type,
          serviceStatus: vehicle.serviceStatus,
          createdAt: vehicle.createdAt,
          provider: vehicle.providerId
            ? {
                name: vehicle.providerId.name,
                status: vehicle.providerId.status,
              }
            : null,
          driver: driver
            ? {
                name: driver.name,
                approval: driver.approval,
                availability: driver.availability,
              }
            : null,
        };
      }),
    );
  } catch (error) {
    next(error);
  }
}

export async function updateAmbulanceStatus(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.ambulanceId),
      400,
      'Invalid ambulance ID',
    );
    const input = z
      .object({ serviceStatus: z.enum(['ready', 'maintenance', 'inactive']) })
      .strict()
      .parse(req.body);
    const vehicle = await Ambulance.findById(req.params.ambulanceId);
    check(vehicle, 404, 'Ambulance not found');
    if (input.serviceStatus !== 'ready') {
      const active = await Assignment.exists({
        ambulanceId: vehicle._id,
        active: true,
      });
      check(
        !active,
        409,
        'An ambulance with an active trip cannot be taken out of service',
      );
      await Driver.updateMany(
        { ambulanceId: vehicle._id },
        { $set: { availability: 'offline' } },
      );
    }
    vehicle.serviceStatus = input.serviceStatus;
    await vehicle.save();
    const driver = await Driver.findOne({ ambulanceId: vehicle._id })
      .select('userId')
      .lean();
    if (driver?.userId) notifyUser(driver.userId, 'dispatch:changed');
    await audit(req, 'AMBULANCE_STATUS_CHANGED', 'Ambulance', vehicle._id, {
      serviceStatus: input.serviceStatus,
    });
    res.json({
      ok: true,
      ambulanceId: vehicle._id,
      serviceStatus: vehicle.serviceStatus,
    });
  } catch (error) {
    next(error);
  }
}

export async function listEmergencies(req, res, next) {
  try {
    const rows = await Emergency.find()
      .sort({ createdAt: -1 })
      .limit(250)
      .populate('reporterId', 'name email')
      .populate('assignedDriverId', 'name')
      .populate('assignmentId', 'status')
      .lean();
    res.json(
      rows.map((e) => ({
        _id: e._id,
        state: e.state,
        incidentType: e.incidentType || 'Emergency assistance',
        district: e.district || '',
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        reporter: e.reporterId
          ? { name: e.reporterId.name, email: e.reporterId.email }
          : null,
        driver: e.assignedDriverId ? { name: e.assignedDriverId.name } : null,
        assignmentStatus: e.assignmentId?.status || null,
        location: e.incidentLocation?.coordinates
          ? {
              lat: e.incidentLocation.coordinates[1],
              lng: e.incidentLocation.coordinates[0],
            }
          : null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function listInvoices(req, res, next) {
  try {
    const rows = await Invoice.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('reporterId', 'name email')
      .populate('providerId', 'name payoutMethod payoutAccountName payoutAccountNumber')
      .populate('driverId', 'name')
      .lean();
    res.json(
      rows.map((i) => ({
        _id: i._id,
        invoiceNumber: i.invoiceNumber,
        invoiceStatus: i.invoiceStatus,
        paymentStatus: i.paymentStatus,
        paymentMethod: i.paymentMethod,
        finalTotalTaka: i.finalTotalTaka ?? null,
        platformCommissionTaka: i.platformCommissionTaka ?? null,
        providerNetTaka: i.providerNetTaka ?? null,
        issuedAt: i.issuedAt,
        paidAt: i.paidAt,
        reporter: i.reporterId
          ? { name: i.reporterId.name, email: i.reporterId.email }
          : null,
        provider: i.providerId ? { name: i.providerId.name } : null,
        driver: i.driverId ? { name: i.driverId.name } : null,
        adminNote: i.adminNote || '',
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function issueReviewedInvoice(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.invoiceId),
      400,
      'Invalid invoice ID',
    );
    const input = issueInvoiceSchema.parse(req.body);
    const invoice = await Invoice.findById(req.params.invoiceId);
    check(invoice, 404, 'Invoice not found');
    check(
      invoice.invoiceStatus === 'NEEDS_REVIEW' &&
        invoice.paymentStatus === 'NOT_READY',
      409,
      'This invoice does not need manual review',
    );
    const policy = await PlatformFarePolicy.findOne({
      ambulanceType: invoice.ambulanceType,
      active: true,
    }).lean();
    const rate = policy?.commissionRateBps ?? 1000;
    const commission = calculateCommissionTaka(input.amountTaka, rate);
    invoice.invoiceStatus = 'ISSUED';
    invoice.paymentStatus = 'UNPAID';
    invoice.fareBasis = 'ADMIN_REVIEW';
    invoice.subtotalTaka = input.amountTaka;
    invoice.finalTotalTaka = input.amountTaka;
    invoice.commissionRateBps = rate;
    invoice.platformCommissionTaka = commission;
    invoice.providerNetTaka = unitsToTaka(
      takaToUnits(input.amountTaka) - takaToUnits(commission),
    );
    invoice.lineItems = [
      {
        code: 'REVIEWED_FARE',
        description: 'Administrator-reviewed ambulance fare',
        quantity: 1,
        unitAmountTaka: input.amountTaka,
        totalAmountTaka: input.amountTaka,
      },
    ];
    invoice.adminNote = input.note;
    await invoice.save();
    await audit(req, 'INVOICE_MANUALLY_ISSUED', 'Invoice', invoice._id, {
      amountTaka: input.amountTaka,
    });
    res.json({
      ok: true,
      invoiceId: invoice._id,
      invoiceStatus: invoice.invoiceStatus,
      finalTotalTaka: invoice.finalTotalTaka,
    });
  } catch (error) {
    next(error);
  }
}

export async function listPayments(req, res, next) {
  try {
    const rows = await Payment.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('invoiceId', 'invoiceNumber finalTotalTaka')
      .populate('reporterId', 'name email')
      .lean();
    res.json(
      rows.map((p) => ({
        _id: p._id,
        transactionId: p.transactionId,
        method: p.method,
        status: p.status,
        amountTaka: p.amountTaka,
        createdAt: p.createdAt,
        paidAt: p.paidAt,
        failureReason: p.failureReason || '',
        invoice: p.invoiceId
          ? {
              invoiceNumber: p.invoiceId.invoiceNumber,
              finalTotalTaka: p.invoiceId.finalTotalTaka,
            }
          : null,
        reporter: p.reporterId
          ? { name: p.reporterId.name, email: p.reporterId.email }
          : null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function listLedger(req, res, next) {
  try {
    const query = query => query.sort({ createdAt: -1 })
      .populate('providerId', 'name payoutMethod payoutAccountName payoutAccountNumber')
      .populate('invoiceId', 'invoiceNumber')
      .populate('paymentId', 'method transactionId').lean();
    const [recent, open] = await Promise.all([
      query(ProviderLedger.find().limit(500)),
      query(ProviderLedger.find({ settlementStatus: 'OPEN' })),
    ]);
    const rows = Array.from(new Map([...open, ...recent].map(row => [String(row._id), row])).values())
      .sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    res.json(
      rows.map((l) => ({
        ...ledgerView(l),
        _id: l._id,
        provider: l.providerId?.name || 'Provider',
        payoutMethod: l.providerId?.payoutMethod || '',
        payoutAccountName: l.providerId?.payoutAccountName || '',
        payoutAccountNumber: l.providerId?.payoutAccountNumber || '',
        invoiceNumber: l.invoiceId?.invoiceNumber || '',
        collectionMethod: l.collectionMethod,
        settlementDirection: l.settlementDirection,
        grossTaka: l.grossTaka,
        platformCommissionTaka: l.platformCommissionTaka,
        providerNetTaka: l.providerNetTaka,
        settlementStatus: l.settlementStatus,
        settlementReference: l.settlementReference || '',
        createdAt: l.createdAt,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function settleLedgerEntry(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.ledgerId),
      400,
      'Invalid ledger ID',
    );
    const input = settlementSchema.parse(req.body);
    const entry = await ProviderLedger.findById(req.params.ledgerId);
    check(entry, 404, 'Ledger entry not found');
    check(
      entry.settlementStatus === 'OPEN',
      409,
      'This ledger entry is already settled',
    );
    entry.settlementStatus = 'SETTLED';
    entry.settlementReference = input.reference;
    entry.note = input.note || entry.note;
    entry.settledAt = new Date();
    await entry.save();
    await audit(req, 'PROVIDER_LEDGER_SETTLED', 'ProviderLedger', entry._id, {
      reference: input.reference,
    });
    res.json({
      ok: true,
      ledgerId: entry._id,
      settlementStatus: entry.settlementStatus,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPricing(req, res, next) {
  try {
    const rows = await PlatformFarePolicy.find({ active: true })
      .sort({ ambulanceType: 1 })
      .lean();
    res.json(
      rows.map((p) => ({
        _id: p._id,
        ambulanceType: p.ambulanceType,
        currency: p.currency,
        baseFareTaka: p.baseFareTaka,
        perKmTaka: p.perKmTaka,
        minimumFareTaka: p.minimumFareTaka,
        waitingPerMinuteTaka: p.waitingPerMinuteTaka,
        commissionRateBps: p.commissionRateBps,
        version: p.version,
        effectiveFrom: p.effectiveFrom,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function updatePricing(req, res, next) {
  try {
    const type = req.params.ambulanceType;
    check(['basic', 'advanced'].includes(type), 400, 'Invalid ambulance type');
    const input = pricingSchema.parse(req.body);
    check(
      input.baseFareTaka > 0 &&
        input.perKmTaka > 0 &&
        input.minimumFareTaka > 0,
      400,
      'Base fare, per-kilometre fare and minimum fare must be greater than zero',
    );
    check(
      input.minimumFareTaka >= input.baseFareTaka,
      400,
      'Minimum fare must be at least the base fare',
    );
    const policy = await PlatformFarePolicy.findOne({
      ambulanceType: type,
      active: true,
    });
    check(
      policy,
      404,
      'Active pricing policy not found. Run the pricing seed script first.',
    );
    policy.set({
      ...input,
      version: (policy.version || 1) + 1,
      effectiveFrom: new Date(),
    });
    await policy.save();
    await audit(req, 'FARE_POLICY_UPDATED', 'PlatformFarePolicy', policy._id, {
      ambulanceType: type,
      version: policy.version,
      ...input,
    });
    res.json({ ok: true, ambulanceType: type, version: policy.version });
  } catch (error) {
    next(error);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const rows = await AdminAuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('adminId', 'name email')
      .lean();
    res.json(
      rows.map((row) => ({
        _id: row._id,
        // Tolerate legacy audit documents created before all fields were standardized.
        action:
          typeof row.action === 'string' && row.action.trim()
            ? row.action
            : 'LEGACY_ACTION',
        targetType: row.targetType || 'System',
        targetId: row.targetId || String(row._id),
        details: row.details || {},
        createdAt: row.createdAt || null,
        admin: row.adminId?.name || 'Administrator',
      })),
    );
  } catch (error) {
    next(error);
  }
}
