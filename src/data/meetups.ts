export const hubs = [
  { id: 'new-york', city: 'New York', country: 'United States', region: 'Americas', lat: 40.71, lon: -74.01, format: 'Founder roundtable' },
  { id: 'mexico-city', city: 'Mexico City', country: 'Mexico', region: 'Americas', lat: 19.43, lon: -99.13, format: 'Coffee and founder introductions' },
  { id: 'london', city: 'London', country: 'United Kingdom', region: 'Europe & Africa', lat: 51.51, lon: -0.13, format: 'Founder roundtable' },
  { id: 'lagos', city: 'Lagos', country: 'Nigeria', region: 'Europe & Africa', lat: 6.52, lon: 3.38, format: 'Peer feedback circle' },
  { id: 'dhaka', city: 'Dhaka', country: 'Bangladesh', region: 'Asia Pacific', lat: 23.81, lon: 90.41, format: 'Coffee and founder introductions' },
  { id: 'singapore', city: 'Singapore', country: 'Singapore', region: 'Asia Pacific', lat: 1.35, lon: 103.82, format: 'Product feedback session' },
  { id: 'sydney', city: 'Sydney', country: 'Australia', region: 'Asia Pacific', lat: -33.87, lon: 151.21, format: 'Founder roundtable' },
];

export const regions = [...new Set(hubs.map(({ region }) => region))];
export const hubPosition = (lat: number, lon: number) => ({
  x: (lon + 180) / 360 * 100,
  y: (84 - lat) / 144 * 100,
});
