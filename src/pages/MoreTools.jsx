import { Link } from 'react-router-dom';
import { Clapperboard, Plane, ShoppingBag, Clock, ArrowRight, Wrench } from 'lucide-react';

// Secondary tools live here so the main navigation stays on the core path:
// checklist, verified services nearby, and the assistant.
const TOOLS = [
  {
    to: '/smart-play',
    icon: Clapperboard,
    title: 'SmartPlay',
    desc: 'Free films, shows, music, podcasts and books you can watch or borrow in Canada.',
    color: 'bg-violet-500/10 text-violet-600',
  },
  {
    to: '/fly-smart',
    icon: Plane,
    title: 'FlySmart',
    desc: 'Compare flights, baggage rules and the cheapest days to travel from Canada.',
    color: 'bg-sky-500/10 text-sky-600',
  },
  {
    to: '/shop-smart',
    icon: ShoppingBag,
    title: 'ShopSmart',
    desc: 'Compare grocery and household prices, and see where your money goes further.',
    color: 'bg-amber-500/10 text-amber-600',
  },
  {
    to: '/time-zones',
    icon: Clock,
    title: 'Time Zones',
    desc: 'Live clocks for every province and territory, so you never call at the wrong hour.',
    color: 'bg-teal-500/10 text-teal-600',
  },
];

export default function MoreTools() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 md:pb-12">
      <div className="mb-6">
        <h1 className="mb-2 flex items-center gap-2 font-heading font-bold text-2xl md:text-3xl">
          <Wrench className="h-6 w-6 text-primary" />
          More tools
        </h1>
        <p className="text-sm text-muted-foreground">
          Extra everyday tools for life in Canada. Your settlement path stays in the main menu: checklist, services
          near you, and Nexa.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TOOLS.map((tool) => (
          <Link
            key={tool.to}
            to={tool.to}
            className="group flex items-start gap-3 rounded-2xl border border-border/50 bg-card p-4 transition-colors hover:border-primary/40"
          >
            <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${tool.color}`}>
              <tool.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-heading text-sm font-bold text-foreground group-hover:text-primary">
                {tool.title}
                <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{tool.desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}