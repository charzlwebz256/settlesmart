import { Link } from 'react-router-dom';
import {
  GraduationCap, Home as HomeIcon, Briefcase, Scale, Heart,
  MapPin, AlertTriangle, Navigation, Newspaper, ListChecks,
  MessageCircle, LayoutGrid,
} from 'lucide-react';
import { motion } from 'framer-motion';

// The core path first (checklist, verified services nearby, assistant), then
// everything else, so a newcomer is never asked to choose from a wall of tools.
const categories = [
  { icon: ListChecks, label: 'Your Checklist', color: 'bg-primary/10 text-primary', path: '/checklist' },
  { icon: Navigation, label: 'Verified Services Near Me', color: 'bg-teal-500/10 text-teal-600', path: '/near-me' },
  { icon: MessageCircle, label: 'Ask Nexa', color: 'bg-indigo-500/10 text-indigo-600', path: '/assistant' },
  { icon: GraduationCap, label: 'Education & Language', color: 'bg-blue-500/10 text-blue-600', path: '/services?category=education' },
  { icon: HomeIcon, label: 'Housing', color: 'bg-emerald-500/10 text-emerald-600', path: '/services?category=housing' },
  { icon: Briefcase, label: 'Jobs', color: 'bg-amber-500/10 text-amber-600', path: '/jobs' },
  { icon: Scale, label: 'Legal & IRCC', color: 'bg-purple-500/10 text-purple-600', path: '/legal' },
  { icon: Heart, label: 'Health & Wellness', color: 'bg-rose-500/10 text-rose-600', path: '/services?category=health' },
  { icon: AlertTriangle, label: 'Emergency Support', color: 'bg-red-500/10 text-red-600', path: '/emergency' },
  { icon: MapPin, label: 'Settlement Services', color: 'bg-orange-500/10 text-orange-600', path: '/services?category=settlement' },
  { icon: Newspaper, label: 'News & Updates', color: 'bg-slate-500/10 text-slate-600', path: '/news' },
  { icon: LayoutGrid, label: 'More Tools', color: 'bg-slate-500/10 text-slate-600', path: '/more-tools' },
];

export default function QuickAccessGrid() {
  return (
    <section className="max-w-7xl mx-auto px-4 py-12">
      <h2 className="font-heading font-bold text-xl md:text-2xl mb-2">Start here</h2>
      <p className="text-muted-foreground text-sm mb-8">
        Build your checklist, find verified services near you, then ask Nexa anything. Everything else is one tap away.
      </p>

      <div className="flex flex-wrap justify-center gap-3 md:gap-4">
        {categories.map((cat, i) => (
          <motion.div
            key={cat.label}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: i * 0.04, duration: 0.4, ease: 'easeOut' }}
            whileHover={{ y: -6, scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="h-full w-[calc(50%-0.375rem)] md:w-[calc(25%-0.75rem)]"
          >
            <Link
              to={cat.path}
              className="group flex h-full flex-col items-center gap-3 p-5 md:p-6 rounded-2xl bg-card border border-border/50 shadow-sm hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 transition-[box-shadow,border-color] duration-300"
            >
              <div className={`w-12 h-12 rounded-xl ${cat.color} flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
                <cat.icon className="w-6 h-6" />
              </div>
              <span className="text-sm font-semibold text-center text-foreground group-hover:text-primary transition-colors">{cat.label}</span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}