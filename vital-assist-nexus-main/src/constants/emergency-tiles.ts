import type { ClosingTile } from "@/components/ui/closing-tiles-sphere";

// Free-license photos from Unsplash (https://unsplash.com/license), served by Unsplash's image CDN.
const photo = (id: string, title: string): ClosingTile => ({
  src: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=480&h=360&q=65`,
  full: `https://images.unsplash.com/photo-${id}?auto=format&fit=max&w=1280&q=75`,
  title,
});

export const emergencyTiles: ClosingTile[] = [
  photo("1554734867-bf3c00a49371", "Ambulance at speed"),
  photo("1663965756675-75ae1cd1394a", "112 ambulance at night"),
  photo("1579684453423-f84349ef60b0", "Surgery team at work"),
  photo("1612574935301-af13ccce9258", "Emergency ambulance"),
  photo("1512102438733-bfa4ed29aef7", "Vital signs monitor"),
  photo("1742016102687-46ee5f824f49", "Paramedic ambulance"),
  photo("1764885449345-d0d6629bf7bf", "Hospital emergency entrance"),
  photo("1620592958945-e3dea3bb1749", "Ambulance on a night call"),
  photo("1764239652391-e1153c215236", "Fire trucks ready"),
  photo("1579037005241-a79202c7e9fd", "Ambulance in the city"),
  photo("1519494026892-80bbd2d6fd0d", "Hospital reception"),
  photo("1647446732151-5b0cdc252b4d", "Ambulance with lights on"),
  photo("1516574187841-cb9cc2ca948b", "IV drip"),
  photo("1775501483950-0dca9fab88ba", "Fire rescue ambulance"),
  photo("1588268393007-068bc70a443d", "Emergency sign at night"),
  photo("1625258110620-b213f56b9267", "Ambulance with lights flashing"),
  photo("1778151270902-cb0ca572f2ee", "Hospital bed"),
  photo("1650256302242-dcb5f6b6ecde", "Ambulances on standby"),
  photo("1787338718195-ee70ca40765b", "Portable patient monitor"),
  photo("1786081062085-258747a24b04", "Ambulance on the highway"),
  photo("1761881917053-a48d16611196", "Trauma center"),
  photo("1636908296177-2d95bad8b8fd", "Yellow ambulance"),
  photo("1694428236627-53da936b042c", "Ambulance at night"),
  photo("1705264895993-c544cf74a0c7", "Ambulance on a city street"),
  photo("1709455645966-dc5f85b19a29", "Ambulance in night traffic"),
];
