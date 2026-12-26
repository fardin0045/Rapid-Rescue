import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  Provider,
  Ambulance,
  Driver,
  User,
  Assignment,
  Invoice,
  ProviderLedger,
} from '../models/index.js';
import { check } from '../services/domain.js';
import { ledgerView } from '../services/settlementService.js';
import { providerFareQuote } from '../services/fareService.js';
import { invoiceView } from '../services/invoiceService.js';
import {
  ambulanceSchema,
  ambulanceStatusSchema,
  providerProfileSchema,
  driverRegistrationSchema,
  reassignmentSchema,
} from '../validation/providerSchemas.js';

async function getProvider(userId, session = null) {
  const query = Provider.findOne({ ownerUserId: userId });
  const provider = await (session ? query.session(session) : query);
  check(provider, 404, 'Provider account not found');
  return provider;
}

function requireApproved(provider) {
  check(provider.status === 'approved', 403, 'Provider approval is required');
}

function driverView(driver) {
  return {
    _id: driver._id,
    name: driver.name,
    monthlySalaryTaka: driver.monthlySalaryTaka ?? 0,
    email: driver.userId?.email || '',
    phone: driver.phone || '',
    licenseNumber: driver.licenseNumber || '',
    district: driver.district || '',
    approval: driver.approval,
    availability: driver.availability,
    locationAccuracyMeters: driver.locationAccuracyMeters ?? null,
    lastLocationAt: driver.lastLocationAt || null,
    lastHeartbeatAt: driver.lastHeartbeatAt || null,
    activeAssignmentId: driver.activeAssignmentId || null,
    ambulance: driver.ambulanceId
      ? {
          _id: driver.ambulanceId._id,
          vehicleCode: driver.ambulanceId.vehicleCode,
          type: driver.ambulanceId.type,
          serviceStatus: driver.ambulanceId.serviceStatus,
        }
      : null,
    createdAt: driver.createdAt,
  };
}

export async function getMyProvider(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    res.json({
      id: provider._id,
      name: provider.name,
      status: provider.status,
      district: provider.district || '',
      contact: provider.contact || '',
      payoutMethod: provider.payoutMethod || '',
      payoutAccountName: provider.payoutAccountName || '',
      payoutAccountNumber: provider.payoutAccountNumber || '',
      createdAt: provider.createdAt,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyProvider(req, res, next) {
  try {
    const data = providerProfileSchema.parse(req.body);
    const provider = await getProvider(req.user._id);
    requireApproved(provider);
    const updated = await Provider.findOneAndUpdate(
      { _id: provider._id, status: 'approved' },
      { $set: data },
      { new: true, runValidators: true },
    );
    check(updated, 403, 'Provider approval is required');
    res.json({
      id: updated._id,
      name: updated.name,
      status: updated.status,
      district: updated.district,
      contact: updated.contact,
      payoutMethod: updated.payoutMethod || '',
      payoutAccountName: updated.payoutAccountName || '',
      payoutAccountNumber: updated.payoutAccountNumber || '',
      createdAt: updated.createdAt,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyOverview(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    const id = provider._id;
    const [
      vehicles,
      ready,
      drivers,
      approvedDrivers,
      onlineDrivers,
      activeTrips,
      totalTrips,
    ] = await Promise.all([
      Ambulance.countDocuments({ providerId: id }),
      Ambulance.countDocuments({ providerId: id, serviceStatus: 'ready' }),
      Driver.countDocuments({ providerId: id }),
      Driver.countDocuments({ providerId: id, approval: 'approved' }),
      Driver.countDocuments({
        providerId: id,
        approval: 'approved',
        availability: 'available',
        lastLocationAt: { $gte: new Date(Date.now() - 90_000) },
        lastHeartbeatAt: { $gte: new Date(Date.now() - 90_000) },
      }),
      Assignment.countDocuments({ providerId: id, active: true }),
      Assignment.countDocuments({ providerId: id }),
    ]);
    res.json({
      vehicles,
      ready,
      drivers,
      approvedDrivers,
      onlineDrivers,
      activeTrips,
      totalTrips,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyAmbulances(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    const [ambulances, drivers] = await Promise.all([
      Ambulance.find({ providerId: provider._id })
        .sort({ createdAt: -1 })
        .lean(),
      Driver.find({ providerId: provider._id })
        .select('name ambulanceId approval availability')
        .lean(),
    ]);
    const byVehicle = new Map(drivers.map((d) => [String(d.ambulanceId), d]));
    res.json(
      ambulances.map((a) => ({
        _id: a._id,
        vehicleCode: a.vehicleCode,
        type: a.type,
        serviceStatus: a.serviceStatus,
        createdAt: a.createdAt,
        driver: byVehicle.get(String(a._id)) || null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function addMyAmbulance(req, res, next) {
  try {
    const input = ambulanceSchema.parse(req.body);
    const provider = await getProvider(req.user._id);
    requireApproved(provider);
    const ambulance = await Ambulance.create({
      providerId: provider._id,
      vehicleCode: input.vehicleCode.toUpperCase(),
      type: input.type,
      serviceStatus: 'inactive',
      demo: false,
    });
    res.status(201).json({
      _id: ambulance._id,
      vehicleCode: ambulance.vehicleCode,
      type: ambulance.type,
      serviceStatus: ambulance.serviceStatus,
      createdAt: ambulance.createdAt,
      driver: null,
    });
  } catch (error) {
    next(error);
  }
}

export async function changeAmbulanceStatus(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.ambulanceId),
      400,
      'Invalid ambulance ID',
    );
    const data = ambulanceStatusSchema.parse(req.body);
    let result;
    await mongoose.connection.transaction(async (session) => {
      const provider = await getProvider(req.user._id, session);
      requireApproved(provider);
      // Guard serializes changes to the same provider's fleet.
      await Provider.updateOne(
        { _id: provider._id, status: 'approved' },
        { $inc: { guard: 1 } },
        { session },
      );
      const vehicle = await Ambulance.findOne({
        _id: req.params.ambulanceId,
        providerId: provider._id,
      }).session(session);
      check(vehicle, 404, 'Ambulance not found');
      if (data.serviceStatus !== 'ready') {
        const assigned = await Assignment.exists({
          ambulanceId: vehicle._id,
          active: true,
        }).session(session);
        check(!assigned, 409, 'This ambulance has an active trip');
        // Taking a vehicle out of service must also take its driver offline.
        await Driver.updateOne(
          { providerId: provider._id, ambulanceId: vehicle._id },
          { $set: { availability: 'offline' } },
          { session },
        );
      }
      vehicle.serviceStatus = data.serviceStatus;
      await vehicle.save({ session });
      result = { _id: vehicle._id, serviceStatus: vehicle.serviceStatus };
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getMyDrivers(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    const drivers = await Driver.find({ providerId: provider._id })
      .populate('userId', 'email')
      .populate('ambulanceId', 'vehicleCode type serviceStatus')
      .sort({ createdAt: -1 })
      .lean();
    res.json(drivers.map(driverView));
  } catch (error) {
    next(error);
  }
}

export async function addMyDriver(req, res, next) {
  try {
    const input = driverRegistrationSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(input.temporaryPassword, 12);
    let newDriverId;
    await mongoose.connection.transaction(async (session) => {
      const provider = await getProvider(req.user._id, session);
      requireApproved(provider);
      await Provider.updateOne(
        { _id: provider._id, status: 'approved' },
        { $inc: { guard: 1 } },
        { session },
      );
      const ambulance = await Ambulance.findOne({
        _id: input.ambulanceId,
        providerId: provider._id,
      }).session(session);
      check(ambulance, 404, 'Ambulance not found in your fleet');
      check(
        !(await Driver.exists({ ambulanceId: ambulance._id }).session(session)),
        409,
        'This ambulance already has an assigned driver',
      );
      check(
        !(await User.exists({ email: input.email }).session(session)),
        409,
        'An account with this email already exists',
      );
      const [user] = await User.create(
        [
          {
            name: input.name,
            email: input.email,
            passwordHash,
            role: 'driver',
            active: true,
          },
        ],
        { session },
      );
      const [driver] = await Driver.create(
        [
          {
            userId: user._id,
            providerId: provider._id,
            ambulanceId: ambulance._id,
            name: input.name,
            monthlySalaryTaka: input.monthlySalaryTaka,
            phone: input.phone,
            licenseNumber: input.licenseNumber.toUpperCase(),
            district: input.district,
            approval: 'pending',
            availability: 'offline',
            simulated: false,
          },
        ],
        { session },
      );
      newDriverId = driver._id;
    });
    const driver = await Driver.findById(newDriverId)
      .populate('userId', 'email')
      .populate('ambulanceId', 'vehicleCode type serviceStatus')
      .lean();
    res.status(201).json(driverView(driver));
  } catch (error) {
    next(error);
  }
}

export async function assignDriverAmbulance(req, res, next) {
  try {
    check(
      mongoose.isValidObjectId(req.params.driverId),
      400,
      'Invalid driver ID',
    );
    const data = reassignmentSchema.parse(req.body);
    let driverId;
    await mongoose.connection.transaction(async (session) => {
      const provider = await getProvider(req.user._id, session);
      requireApproved(provider);
      await Provider.updateOne(
        { _id: provider._id, status: 'approved' },
        { $inc: { guard: 1 } },
        { session },
      );
      const driver = await Driver.findOne({
        _id: req.params.driverId,
        providerId: provider._id,
      }).session(session);
      check(driver, 404, 'Driver not found');
      check(
        driver.availability === 'offline' && !driver.activeAssignmentId,
        409,
        'Driver must be offline with no active trip',
      );
      check(
        !(await Assignment.exists({
          driverId: driver._id,
          active: true,
        }).session(session)),
        409,
        'Driver has an active trip',
      );
      check(
        await Ambulance.exists({
          _id: data.ambulanceId,
          providerId: provider._id,
        }).session(session),
        404,
        'Ambulance not in your fleet',
      );
      check(
        !(await Driver.exists({
          ambulanceId: data.ambulanceId,
          _id: { $ne: driver._id },
        }).session(session)),
        409,
        'Ambulance is already assigned to another driver',
      );
      driver.ambulanceId = data.ambulanceId;
      await driver.save({ session });
      driverId = driver._id;
    });
    const driver = await Driver.findById(driverId)
      .populate('userId', 'email')
      .populate('ambulanceId', 'vehicleCode type serviceStatus')
      .lean();
    res.json(driverView(driver));
  } catch (error) {
    next(error);
  }
}

export async function getProviderAssignments(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    const assignments = await Assignment.find({ providerId: provider._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('driverId', 'name district')
      .populate('ambulanceId', 'vehicleCode')
      .populate('fareQuoteId')
      .populate('invoiceId')
      .populate('emergencyId', 'district incidentType state createdAt')
      .lean();
    res.json(
      assignments.map((a) => ({
        _id: a._id,
        status: a.status,
        active: a.active,
        createdAt: a.createdAt,
        acceptedAt: a.acceptedAt,
        driver: a.driverId
          ? { name: a.driverId.name, district: a.driverId.district }
          : null,
        ambulance: a.ambulanceId
          ? { vehicleCode: a.ambulanceId.vehicleCode }
          : null,
        fareQuote: providerFareQuote(a.fareQuoteId),
        invoice: invoiceView(a.invoiceId),
        emergency: a.emergencyId
          ? {
              _id: a.emergencyId._id,
              district: a.emergencyId.district,
              incidentType: a.emergencyId.incidentType,
              state: a.emergencyId.state,
            }
          : null,
      })),
    );
  } catch (error) {
    next(error);
  }
}

export async function getMyFinance(req, res, next) {
  try {
    const provider = await getProvider(req.user._id);
    requireApproved(provider);
    const [invoices, recentLedger, openLedger, paidTotals] = await Promise.all([
      Invoice.find({ providerId: provider._id })
        .sort({ createdAt: -1 })
        .limit(150)
        .lean(),
      ProviderLedger.find({ providerId: provider._id })
        .sort({ createdAt: -1 })
        .limit(150)
        .populate('invoiceId', 'invoiceNumber')
        .lean(),
      ProviderLedger.find({ providerId: provider._id, settlementStatus: 'OPEN' })
        .sort({ createdAt: -1 })
        .populate('invoiceId', 'invoiceNumber')
        .lean(),
      Invoice.aggregate([
        { $match: { providerId: provider._id, paymentStatus: 'PAID' } },
        {
          $group: {
            _id: null,
            grossTaka: { $sum: '$finalTotalTaka' },
            providerNetTaka: { $sum: '$providerNetTaka' },
            commissionTaka: { $sum: '$platformCommissionTaka' },
          },
        },
      ]),
    ]);
    // Include every open invoice so older dues remain payable even after 150 trips.
    const ledger = Array.from(new Map([...openLedger, ...recentLedger].map(row => [String(row._id), row])).values())
      .sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    const rows = ledger.map((item) => ({
      ...ledgerView(item),
      _id: item._id,
      invoiceNumber: item.invoiceId?.invoiceNumber || '',
      collectionMethod: item.collectionMethod,
      settlementDirection: item.settlementDirection,
      grossTaka: item.grossTaka,
      platformCommissionTaka: item.platformCommissionTaka,
      providerNetTaka: item.providerNetTaka,
      settlementStatus: item.settlementStatus,
      settlementReference: item.settlementReference || '',
      createdAt: item.createdAt,
    }));
    const totals = paidTotals[0] || {
      grossTaka: 0,
      providerNetTaka: 0,
      commissionTaka: 0,
    };
    res.json({
      commissionPaymentDestinations: { bkash: process.env.PLATFORM_COMMISSION_BKASH || '', bank: process.env.PLATFORM_COMMISSION_BANK || '' },
      totals: {
        ...totals,
        commissionDueTaka: (await ProviderLedger.aggregate([
          { $match: { providerId: provider._id, settlementDirection: 'PROVIDER_OWES_PLATFORM', settlementStatus: 'OPEN' } },
          { $group: { _id: null, total: { $sum: { $subtract: [{ $round: [{ $multiply: ['$platformCommissionTaka', 100] }, 0] }, { $ifNull: ['$settledUnits', 0] }] } } } },
        ]))[0]?.total / 100 || 0,
        payoutDueTaka: (await ProviderLedger.aggregate([
          { $match: { providerId: provider._id, settlementDirection: 'PLATFORM_OWES_PROVIDER', settlementStatus: 'OPEN' } },
          { $group: { _id: null, total: { $sum: { $subtract: [{ $round: [{ $multiply: ['$providerNetTaka', 100] }, 0] }, { $ifNull: ['$settledUnits', 0] }] } } } },
        ]))[0]?.total / 100 || 0,
      },
      invoices: invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        invoiceStatus: i.invoiceStatus,
        paymentStatus: i.paymentStatus,
        paymentMethod: i.paymentMethod,
        finalTotalTaka: i.finalTotalTaka ?? null,
        platformCommissionTaka: i.platformCommissionTaka ?? null,
        providerNetTaka: i.providerNetTaka ?? null,
        issuedAt: i.issuedAt,
        paidAt: i.paidAt,
      })),
      ledger: rows,
    });
  } catch (error) {
    next(error);
  }
}
