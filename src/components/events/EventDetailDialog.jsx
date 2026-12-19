import { Calendar, Clock, MapPin, Globe, Users, ExternalLink, Bookmark, BookmarkCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import EventCalendarActions from '@/components/events/EventCalendarActions';
import { eventLocation } from '@/lib/eventCalendar';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const categoryLabels = {
  workshop: 'Workshop', community: 'Community', language: 'Language', employment: 'Employment',
  health: 'Health', legal: 'Legal', housing: 'Housing', social: 'Social', orientation: 'Orientation',
};

// Full details for one community event, with the same add-to-calendar actions
// as the card.
export default function EventDetailDialog({ event, open, onOpenChange, saved, onSave }) {
  const { t } = useLanguage();
  if (!event) return null;

  let dateDisplay = event.date;
  try {
    dateDisplay = format(parseISO(event.date), 'EEEE, MMMM d, yyyy');
  } catch {
    // Keep the raw date.
  }
  const place = eventLocation(event);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg leading-snug">{event.title}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          <Badge className="border-0 bg-primary/10 text-primary text-[10px]">
            {categoryLabels[event.category] || 'Event'}
          </Badge>
          {event.is_free && <Badge className="border-0 bg-green-500/10 text-green-600 text-[10px]">Free</Badge>}
          {event.is_online && <Badge className="border-0 bg-sky-500/10 text-sky-600 text-[10px]">Online</Badge>}
        </div>

        <div className="space-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 flex-shrink-0 text-primary/60" />
            <span>{dateDisplay}</span>
          </div>
          {(event.time || event.end_time) && (
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 flex-shrink-0 text-primary/60" />
              <span>{[event.time, event.end_time].filter(Boolean).join(' – ')}</span>
            </div>
          )}
          {place && (
            <div className="flex items-start gap-2">
              {event.is_online
                ? <Globe className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-sky-500" />
                : <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary/60" />}
              <span>{place}</span>
            </div>
          )}
          {event.organizer && (
            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 flex-shrink-0 text-primary/60" />
              <span>{event.organizer}</span>
            </div>
          )}
          {event.languages?.length > 0 && (
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 flex-shrink-0 text-primary/60" />
              <span>{event.languages.join(', ')}</span>
            </div>
          )}
        </div>

        {event.description && (
          <p className="text-sm leading-relaxed text-muted-foreground">{event.description}</p>
        )}

        <EventCalendarActions event={event} />

        {onSave && (
          <Button
            variant={saved ? 'secondary' : 'outline'}
            onClick={() => onSave(event)}
            className="w-full gap-1.5 rounded-xl text-xs"
          >
            {saved ? <BookmarkCheck className="h-3.5 w-3.5 text-primary" /> : <Bookmark className="h-3.5 w-3.5" />}
            {saved ? t('events.saved') : t('events.save')}
          </Button>
        )}

        {event.registration_url && (
          <a href={event.registration_url} target="_blank" rel="noopener noreferrer">
            <Button className={cn('w-full gap-1.5 rounded-xl text-xs')}>
              Register <ExternalLink className="h-3 w-3" />
            </Button>
          </a>
        )}
      </DialogContent>
    </Dialog>
  );
}