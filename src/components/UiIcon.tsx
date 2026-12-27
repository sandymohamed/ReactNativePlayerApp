import React from 'react';
import Svg, {Path} from 'react-native-svg';
import {colors} from '../theme';
const paths = {
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z', search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', live:'M3 5h18v14H3z M8 22h8', movie:'M3 8h18v13H3z M3 8l3-5 15 0-3 5 M9 3l-3 5 M15 3l-3 5', series:'M3 7h18v14H3z M6 3h12 M9 11l6 3-6 3z', bookmark:'M6 3h12v18l-6-4-6 4z', settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2', playlist:'M3 5h14 M3 10h14 M3 15h8 M15 14l6 4-6 4z', device:'M7 2h10v20H7z M10 18h4', play:'M8 4l13 8-13 8z', arrow:'M9 5l7 7-7 7', refresh:'M20 7a9 9 0 1 0 1 9 M20 2v6h-6', history:'M3 12a9 9 0 1 0 3-7 M3 3v6h6 M12 7v5l4 2', back:'M15 5l-7 7 7 7', grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', list:'M3 5h18 M3 12h18 M3 19h18'
};
export type IconName = keyof typeof paths;
export default function UiIcon({name,size=22,color=colors.text}:{name:IconName;size?:number;color?:string}) {return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/></Svg>;}
