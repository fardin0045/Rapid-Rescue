import { model, ref, enumeration, point, Schema } from './shared.js';

export const Hospital = model(
  'Hospital',
  {
    name: String,
    officialName: String,
    banglaName: String,
    ownership: {
      type: String,
      enum: ['government', 'private', 'nonprofit', 'unknown'],
      default: 'unknown',
    },
    category: {
      type: String,
      default: 'unknown',
    },
    categoryEvidence: String,
    division: String,
    upazila: String,
    administrativeAreaMethod: String,
    administrativeAreaSource: String,
    externalIds: [
      {
        source: String,
        id: String,
      },
    ],
    provenance: [
      {
        source: String,
        externalId: String,
        url: String,
        license: String,
        retrievedAt: Date,
        updatedAt: Date,
      },
    ],
    fieldEvidence: Schema.Types.Mixed,
    emergencyInformation: Schema.Types.Mixed,
    capabilities: [
      {
        name: String,
        status: String,
        evidenceUrl: String,
        verifiedAt: Date,
      },
    ],
    lastVerifiedAt: Date,
    duplicateOfSourceId: {
      type: String,
      default: null,
    },
    location: point,
    district: String,
    demo: {
      type: Boolean,
      default: false,
    },
    sourceId: String,
    nameLocal: String,
    address: String,
    contact: String,
    website: String,
    source: String,
    sourceUrl: String,
    license: String,
    verificationState: String,
    sourceUpdatedAt: Date,
    retrievedAt: Date,
    facilities: {
      type: String,
      default: 'Capabilities and patient acceptance are not verified',
    },
  },
  [
    [{ location: '2dsphere' }, {}],
    [
      { sourceId: 1 },
      {
        unique: true,
        sparse: true,
      },
    ],
    [
      {
        district: 1,
        division: 1,
        category: 1,
        ownership: 1,
      },
      {},
    ],
  ],
);

// Real-time tracking sessions
