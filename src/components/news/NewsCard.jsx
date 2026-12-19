import { useState } from 'react';
import { CalendarDays, ExternalLink, MapPin, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import VerifiedSourceBadge from '@/components/news/VerifiedSourceBadge';
import {
  fallbackImage,
  formatPublishedDate,
  getSourceStyle,
  imageForArticle,
  isRecent,
  isSafeUrl,
  isVerifiedSource,
} from '@/lib/newsMeta';

// One news card: topic picture, headline, summary, and the date, source and
// link to the full story on the publisher's own site.
export default function NewsCard({ article, category }) {
  const fresh = isRecent(article.time_ago);
  const hasLink = isSafeUrl(article.url);
  const [image, setImage] = useState(() => imageForArticle(article, category));
  const published = formatPublishedDate(article);

  return (
    <article
      className={cn(
        'group bg-card rounded-2xl border overflow-hidden flex flex-col transition-all hover:shadow-md',
        article.category === 'breaking' || category === 'breaking'
          ? 'border-red-200/60 hover:border-red-300'
          : 'border-border/50 hover:border-primary/20'
      )}
    >
      <div className="relative h-40 overflow-hidden bg-muted">
        <img
          src={image}
          alt=""
          loading="lazy"
          onError={() => setImage(fallbackImage(article, category))}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
          {fresh && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-white bg-red-600 px-2 py-0.5 rounded-full">
              <Radio className="w-2.5 h-2.5" /> LIVE
            </span>
          )}
          {article.is_local && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-white bg-teal-600 px-2 py-0.5 rounded-full">
              <MapPin className="w-2.5 h-2.5" /> Local
            </span>
          )}
        </div>
        {article.category && (
          <span className="absolute bottom-2 left-2 text-[10px] font-bold uppercase tracking-wide text-white/90">
            {article.category}
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col gap-2 flex-1">
        <h3 className="font-heading font-bold text-sm leading-snug line-clamp-2">
          {hasLink ? (
            <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
              {article.title}
            </a>
          ) : (
            article.title
          )}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{article.summary}</p>

        <div className="mt-auto pt-2 border-t border-border/40 space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-md', getSourceStyle(article.source))}>
                {article.source || 'Source not confirmed'}
              </span>
              <VerifiedSourceBadge verified={isVerifiedSource(article)} />
            </div>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <CalendarDays className="w-3 h-3" />
              {published || 'Date not confirmed'}
            </span>
          </div>
          {hasLink ? (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              Read full story at {article.source || 'the publisher'}
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="text-[11px] text-muted-foreground">Original link unavailable, verify before sharing</span>
          )}
        </div>
      </div>
    </article>
  );
}