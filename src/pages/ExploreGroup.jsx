import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import PageNotFound from '@/lib/PageNotFound';
import { findExploreGroup } from '@/lib/navigationConfig';

// One page for every Explore group: /explore/money-benefits, /explore/housing,
// /explore/health and /explore/work-study.
export default function ExploreGroup() {
  const { group: slug } = useParams();
  const group = findExploreGroup(slug);

  if (!group) return <PageNotFound />;

  const Icon = group.icon;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 pb-24 md:pb-12">
      <Link
        to="/explore"
        className="mb-5 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-70"
      >
        <ChevronLeft className="h-5 w-5" />
        Explore
      </Link>

      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold md:text-3xl">{group.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
        </div>
      </div>

      <div className="space-y-2">
        {group.items.map((item, index) => {
          const ItemIcon = item.icon;
          return (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.04 }}
            >
              <Link
                to={item.path}
                className="group flex min-h-[72px] items-center gap-3 rounded-2xl border border-border/50 bg-card p-4 transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <ItemIcon className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-sm font-bold transition-colors group-hover:text-primary">
                    {item.label}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                </div>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary" />
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}