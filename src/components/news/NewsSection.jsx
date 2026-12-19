import NewsCard from '@/components/news/NewsCard';
import NewsFeaturedCard from '@/components/news/NewsFeaturedCard';

// One lead story with a large picture, then the rest as picture cards. Each
// card carries its publication date, its source and a direct link to the
// full story.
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
    <div className="space-y-4">
      <NewsFeaturedCard article={lead} category={category} />

      {rest.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rest.map((article, i) => (
            <NewsCard key={`${article.url || article.title}-${i}`} article={article} category={category} />
          ))}
        </div>
      )}
    </div>
  );
}