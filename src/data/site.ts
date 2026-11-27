export const email = 'foundermonk@gmail.com';
const callSubject = encodeURIComponent('Book a call');
const callBody = encodeURIComponent('Hi Founder Monk,\r\n\r\nI’d like to book a call to discuss my idea. Here’s a little about it:\r\n\r\n');
export const callHref = `mailto:${email}?subject=${callSubject}&body=${callBody}`;
export const formEndpoint = `https://formsubmit.co/ajax/${email}`;

export const topics = {
  website: 'Build a website',
  app: 'Build an iOS/Android app',
  mvp: 'Launch an MVP',
  maintenance: 'Maintenance & support',
  review: 'Technical review',
  community: 'Join the community',
  other: 'Other',
};
