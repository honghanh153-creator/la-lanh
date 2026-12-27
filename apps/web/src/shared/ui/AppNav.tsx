import { CalendarBlank, Cards, HeartStraight, House, Planet, User } from "@phosphor-icons/react";
import { NavLink } from "react-router-dom";

import { HOME_COMPACT_COPY } from "../../features/home/compact/copy";
import { homeCompactOn } from "../../features/home/compact/flag";

const items = [
  { to: "/home", label: "Hôm nay", icon: House },
  { to: "/insights", label: "Khám phá", icon: Planet },
  { to: "/radar", label: "Hợp gu", icon: HeartStraight },
  { to: "/profile", label: "Mình", icon: User },
] as const;

// US-27: with the compact Trang chủ on, the week and Tarot move into the bar; "Mình" stays one tap
// away in the Trang chủ header.
const compactItems = [
  { to: "/home", label: "Hôm nay", icon: House },
  { to: "/week", label: HOME_COMPACT_COPY.navWeek, icon: CalendarBlank },
  { to: "/tarot", label: HOME_COMPACT_COPY.navTarot, icon: Cards },
  { to: "/radar", label: "Hợp gu", icon: HeartStraight },
  { to: "/insights", label: "Khám phá", icon: Planet },
] as const;

export function AppNav() {
  const list = homeCompactOn() ? compactItems : items;
  return (
    <nav aria-label="Điều hướng chính" className="app-nav" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
      {list.map(({ to, label, icon: Icon }) => (
        <NavLink className={({ isActive }) => isActive ? "app-nav__item app-nav__item--active" : "app-nav__item"} key={to} to={to}>
          {({ isActive }) => <><Icon aria-hidden="true" size={24} weight={isActive ? "fill" : "regular"} /><span>{label}</span></>}
        </NavLink>
      ))}
    </nav>
  );
}
