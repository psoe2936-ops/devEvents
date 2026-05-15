export interface Event {
  image: string;
  title: string;
  slug: string;
  location: string;
  date: string;
  time: string;
}

export const events: Event[] = [
  {
    image: "/images/event1.png",
    title: "Open Source Summit North America 2026",
    slug: "open-source-summit-north-america-2026",
    location: "Minneapolis, Minnesota",
    date: "May 18, 2026",
    time: "9:00 AM CDT",
  },
  {
    image: "/images/event2.png",
    title: "React Summit 2026",
    slug: "react-summit-2026",
    location: "Amsterdam, Netherlands",
    date: "June 12, 2026",
    time: "9:00 AM CEST",
  },
  {
    image: "/images/event3.png",
    title: "WWDC26",
    slug: "wwdc26",
    location: "Online and Apple Park, California",
    date: "June 8, 2026",
    time: "10:00 AM PDT",
  },
  {
    image: "/images/event4.png",
    title: "Config 2026",
    slug: "config-2026",
    location: "San Francisco, California",
    date: "June 23, 2026",
    time: "10:00 AM PDT",
  },
  {
    image: "/images/event5.png",
    title: "KubeCon + CloudNativeCon North America 2026",
    slug: "kubecon-cloudnativecon-north-america-2026",
    location: "Salt Lake City, Utah",
    date: "November 9, 2026",
    time: "9:00 AM MST",
  },
  {
    image: "/images/event6.png",
    title: "Web Summit 2026",
    slug: "web-summit-2026",
    location: "Lisbon, Portugal",
    date: "November 10, 2026",
    time: "9:00 AM WET",
  },
];
