import mongoose from 'mongoose';

export const { Schema } = mongoose;

export const ref = (model, required = true) => ({
  type: Schema.Types.ObjectId,
  ref: model,
  required,
});

export const enumeration = (values, value) => ({
  type: String,
  enum: values.split(' '),
  default: value,
  required: true,
});

export const point = new Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: (v) =>
        v.length === 2 &&
        v.every(Number.isFinite) &&
        Math.abs(v[0]) <= 180 &&
        Math.abs(v[1]) <= 90,
    },
  },
  { _id: false },
);

export function model(name, fields, indexes = []) {
  const schema = new Schema(fields, { timestamps: true });

  for (const [keys, opts] of indexes) {
    schema.index(keys, opts);
  }

  return mongoose.model(name, schema);
}
