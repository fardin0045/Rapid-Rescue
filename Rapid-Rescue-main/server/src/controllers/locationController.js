import { User } from '../models/index.js';
import { locationSchema } from '../validation/emergencySchemas.js';
import { pointOf, check } from '../services/domain.js';

export async function updateMyLocation(req, res, next) {
      try {
        const data = locationSchema.parse(
          req.body,
        );

        const recordedAt = new Date(
          data.locationTimestamp,
        );

        const age =
          Date.now() - recordedAt.getTime();

        check(
          age >= -5000 && age <= 15000,
          422,
          "GPS location is too old. Wait for a fresh reading.",
        );

        // Save only a fresh reading.
        // Older coordinates cannot overwrite newer ones.
        const result = await User.updateOne(
          {
            _id: req.user._id,

            $or: [
              {
                locationRecordedAt: {
                  $exists: false,
                },
              },
              {
                locationRecordedAt: null,
              },
              {
                locationRecordedAt: {
                  $lt: recordedAt,
                },
              },
            ],
          },

          {
            $set: {
              currentLocation: pointOf(data),
              locationAccuracyMeters:
                data.accuracyMeters,
              locationRecordedAt: recordedAt,
            },
          },
        );

        res.json({
          ok: true,
          updated: result.modifiedCount > 0,
          message: "GPS update received",
        });
      } catch (error) {
        next(error);
      }
}
