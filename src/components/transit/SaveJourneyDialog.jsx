import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Bookmark } from 'lucide-react';

// Saving a journey is one tap plus a short name, because the name is what brings
// the whole commute back later.
export default function SaveJourneyDialog({ open, onOpenChange, suggestion, onSave }) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (open) setName(suggestion || '');
  }, [open, suggestion]);

  const submit = (event) => {
    event.preventDefault();
    onSave?.(name.trim() || suggestion || 'My journey');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-base leading-snug">Save this journey</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Give it a short name, like Work commute. It is kept on this device and comes back in one tap.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="saved-journey-name" className="sr-only">
            Journey name
          </label>
          <Input
            id="saved-journey-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={40}
            placeholder="Work commute"
            className="rounded-xl"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="gap-1.5 rounded-xl">
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Save journey
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}