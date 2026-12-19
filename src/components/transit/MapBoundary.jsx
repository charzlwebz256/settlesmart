import React from 'react';

// Keeps a broken map from taking the whole page down: the rest of the planner
// stays usable and the failure is stated plainly.
export default class MapBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-muted p-6">
          <p className="max-w-xs text-center text-[11px] leading-relaxed text-muted-foreground">
            The street map could not start in this browser. Directions, journeys and nearby stops below still work.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}