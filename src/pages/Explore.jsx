import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { EXPLORE_GROUPS } from '@/lib/navigationConfig';

function GroupCard({ group, index }) {
  const Icon = group.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.3, delay: index * 0.05, ease: 'easeOut' }}
      className="h-full"
    >
      <Link
        to={`/explore/${group.slug}`}
        className="group flex h-full flex-col gap-3 rounded-2xl border border-border/50 bg-card p-5 shadow-sm transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 transition-transform duration-300 group-hover:scale-110">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <h2 className="font-heading text-base font-bold transition-colors group-hover:text-primary">
            {group.title}
          </h2>
        </div>
        <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{group.description}</p>
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            {group.items.length} {group.items.length === 1 ? 'tool' : 'tools'}
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground/40 transition-colors group-hover:text-primary" />
        </div>
      </Link>
    </motion.div>
  );
}

export default function Explore() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-24 md:pb-12">
      <div className="mb-6">
        <h1 className="mb-2 font-heading text-2xl font-bold md:text-3xl">Explore</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Five places to start, grouped the way life actually works. Open a card to see the tools inside.
        </p>
      </div>

      <Link
        to="/assistant"
        className="group mb-8 flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
      >
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Sparkles className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-bold">Not sure where to start?</p>
          <p className="text-xs text-muted-foreground">Ask Nexa for a plan built around your province and status.</p>
        </div>
        <ArrowRight className="h-4 w-4 flex-shrink-0 text-primary/60 transition-colors group-hover:text-primary" />
      </Link>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {EXPLORE_GROUPS.map((group, index) => (
          <GroupCard key={group.slug} group={group} index={index} />
        ))}
      </div>
    </div>
  );
}