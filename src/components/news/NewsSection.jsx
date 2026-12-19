import { Newspaper, Star } from 'lucide-react';
import NewsCard from '@/components/news/NewsCard';
import NewsFeaturedCard from '@/components/news/NewsFeaturedCard';

// A "Featured story" section leads the page with the biggest story, then the
// rest follow as picture cards. Each card carries its publication date, its
// source, a verified-source badge and a direct link to the full story.
export default function NewsSection({ articles, category }) {
  if (!articles || articles.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p className="text-sm">No articles found. Click Refresh to load the latest news.</p>
      </div>
    );
  }

  const [lead, ...rest] = articles;

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center gap-2 mb-3">
          <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Star className="w-4 h-4" />
          </span>
          <h2 className="font-heading font-bold text-lg">Featured story</h2>
        </div>
        <NewsFeaturedCard article={lead} category={category} />
      </section>

      {rest.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
              <Newspaper className="w-4 h-4" />
            </span>
            <h2 className="font-heading font-bold text-lg">Latest stories</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rest.map((article, i) => (
              <NewsCard key={`${article.url || article.title}-${i}`} article={article} category={category} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}