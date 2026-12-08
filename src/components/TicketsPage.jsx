import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useLang } from "../lib/i18n";
import { formatEventDateTime } from "../lib/ticketing/format";
import { Stores } from "./site/parts";

function useUpcomingEvents() {
  const [events, setEvents] = useState(null);

  useEffect(() => {
    let active = true;
    supabase
      .from("events")
      .select("slug, title, cover_url, starts_at, venue_name")
      .eq("is_published", true)
      .eq("show_on_homepage", true)
      .gte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(12)
      .then(
        ({ data }) => {
          if (active) setEvents(data ?? []);
        },
        () => {
          if (active) setEvents([]);
        },
      );
    return () => {
      active = false;
    };
  }, []);

  return events;
}

export default function TicketsPage() {
  const { t, lang } = useLang();
  const events = useUpcomingEvents();

  return (
    <div className="page page-wide">
      <div className="page-intro">
        <h1 className="page-title">{t.ticketsTitle}</h1>
        <p className="page-lead">{t.ticketsLead}</p>
      </div>

      <div className="page-body">
        {events && events.length > 0 && (
          <div className="events">
            {events.map((event) => (
              <Link key={event.slug} className="event" to={`/akce/${event.slug}`}>
                {event.cover_url && <img src={event.cover_url} alt="" loading="lazy" />}
                <span className="event-when">{formatEventDateTime(event.starts_at, lang)}</span>
                <span className="event-text">
                  <h2>{event.title}</h2>
                  <span>{event.venue_name}</span>
                </span>
              </Link>
            ))}
          </div>
        )}

        {events && events.length === 0 && (
          <div className="panel empty">
            <p>{t.ticketsEmpty}</p>
            <Stores label={t.availableOn} />
          </div>
        )}
      </div>
    </div>
  );
}
