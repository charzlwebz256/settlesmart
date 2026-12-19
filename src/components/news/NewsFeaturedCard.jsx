import { useState } from 'react';
import { CalendarDays, ExternalLink, MapPin, Radio, Sparkles } from 'lucide-react';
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

// The lead story: a large picture beside a bigger headline and summary, with
// the publication date, the source and a direct link to the full story.
export default function NewsFeaturedCard({ article, category }) {
  const fresh = isRecent(article.time_ago);
  const hasLink = isSafeUrl(article.url);
  const [image, setImage] = useState(() => imageForArticle(article, category));
  const published = formatPublishedDate(article);

  return (
    <article className="group bg-card rounded-2xl border border-border/50 overflow-hidden md:flex transition-all hover:shadow-md">
      <div className="relative md:w-1/2 aspect-video md:aspect-auto md:min-h-[300px] overflow-hidden bg-muted">
        <img
          src={image}
          alt=""
          onError={() => setImage(fallbackImage(article, category))}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent md:bg-gradient-to-r" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="flex items-center gap-1 text-[10px] font-bold text-white bg-primary px-2 py-0.5 rounded-full">
            Top story
          </span>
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
          <span className="absolute bottom-3 left-3 text-[10px] font-bold uppercase tracking-wide text-white/90">
            {article.category}
          </span>
        )}
      </div>

      <div className="p-5 md:w-1/2 flex flex-col gap-2">
        <h2 className="font-heading font-extrabold text-lg md:text-2xl leading-tight line-clamp-3">
          {hasLink ? (
            <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
              {article.title}
            </a>
          ) : (
            article.title
          )}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4">{article.summary}</p>
        <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-primary/70">
          <Sparkles className="w-2.5 h-2.5" /> Nexa summary, AI-written, not the publisher's text
        </p>

        <div className="mt-auto pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={cn('text-xs font-bold px-2 py-0.5 rounded-md', getSourceStyle(article.source))}>
              {article.source || 'Source not confirmed'}
            </span>
            <VerifiedSourceBadge verified={isVerifiedSource(article)} />
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="w-3 h-3" />
            {published || 'Date not confirmed'}
            {article.time_ago && published !== article.time_ago && <span>· {article.time_ago}</span>}
          </span>
        </div>

        {hasLink ? (
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold hover:bg-primary/90 transition-colors"
          >
            Read the full story at {article.source || 'the publisher'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ) : (
          <span className="text-[11px] text-muted-foreground">Original link unavailable, verify before sharing</span>
        )}
      </div>
    </article>
  );
}