export const regions = [
  ['Dhaka', 23.8103, 90.4125],
  ['Chattogram', 22.3569, 91.7832],
  ['Sylhet', 24.8949, 91.8687],
  ['Rajshahi', 24.3745, 88.6042],
  ['Khulna', 22.8456, 89.5403],
  ['Rangpur', 25.7439, 89.2752],
  ['Barishal', 22.701, 90.3535],
  ['Mymensingh', 24.7471, 90.4203],
];

export const labels = {
  CREATED: 'Request received',
  SEARCHING: 'Searching nearby',
  OFFERED: 'Driver notified',
  ASSIGNED: 'Driver assigned',
  EN_ROUTE: 'Ambulance en route',
  ARRIVED: 'Driver has arrived',
  TRANSPORTING: 'On the way to hospital',
  COMPLETED: 'Trip completed',
  CANCELLED: 'Request cancelled',
  UNFULFILLED: 'No driver available',
};

export const translations = {
  en: { sos: 'Request an ambulance', location: 'Your incident location' },
  bn: {
    sos: 'অ্যাম্বুলেন্স অনুরোধ করুন',
    location: 'আপনার ঘটনার অবস্থান',
  },
};
