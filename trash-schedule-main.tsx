export default async function(req: Request): Promise<Response> {
  // Configuration data (hardcoded from original config.json)
  const config = {
    startDate: "2024-01-01",
    startDateStatus: "trash and recycling",
    endDate: "2025-12-31",
    holidays: [
      "2024-01-01",
      "2024-05-27", 
      "2024-07-04",
      "2024-09-02",
      "2024-11-28",
      "2024-12-25",
      "2025-01-01",
      "2025-05-26",
      "2025-07-04", 
      "2025-09-01",
      "2025-11-27",
      "2025-12-25"
    ]
  };

  // Helper to format date for ICS (YYYYMMDD)
  function formatICSDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  // Helper to get day of week (0=Sunday, 1=Monday, ..., 6=Saturday)
  function getWeekday(date: Date): number {
    return date.getDay();
  }

  // Helper to get start of week (Monday)
  function getStartOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    return new Date(d.setDate(diff));
  }

  // Helper to add days to a date
  function addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  // Helper to add weeks to a date
  function addWeeks(date: Date, weeks: number): Date {
    return addDays(date, weeks * 7);
  }

  function createCalendar() {
    const events = [];
    const startDate = new Date(config.startDate);
    const endDate = new Date(config.endDate);
    
    let currentDate = new Date(startDate);
    
    // Adjust start date to the first Wednesday (weekday 3, where Monday=1)
    const currentWeekday = getWeekday(currentDate);
    const wednesdayWeekday = 3; // Wednesday (0=Sunday, 3=Wednesday)
    
    if (currentWeekday !== wednesdayWeekday) {
      const daysToAdd = (wednesdayWeekday - currentWeekday + 7) % 7;
      currentDate = addDays(currentDate, daysToAdd);
    }

    let isTrashAndRecycling = config.startDateStatus === 'trash and recycling';

    while (currentDate <= endDate) {
      let eventDate = new Date(currentDate);

      // Check for holiday in the current week
      const weekStart = getStartOfWeek(currentDate);
      const weekHasHoliday = config.holidays.some(holiday => {
        const holidayDate = new Date(holiday);
        return holidayDate >= weekStart && holidayDate <= currentDate;
      });

      // If holiday, schedule for Thursday instead of Wednesday
      if (weekHasHoliday) {
        eventDate = addDays(currentDate, 1); // Move to Thursday
      }

      // Create all-day event
      const nextDay = addDays(eventDate, 1);
      
      events.push({
        start: formatICSDate(eventDate),
        end: formatICSDate(nextDay),
        summary: isTrashAndRecycling ? 'Trash and Recycling Day' : 'Trash Day'
      });

      // Move to next week and toggle the event type
      currentDate = addWeeks(currentDate, 1);
      isTrashAndRecycling = !isTrashAndRecycling;
    }

    return events;
  }

  const url = new URL(req.url);

  // Handle different endpoints
  if (url.pathname === "/trash-schedule.ics" || url.pathname === "/") {
    const events = createCalendar();
    
    let icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Trash Collection Schedule//EN
`;

    events.forEach((event) => {
      icsContent += `BEGIN:VEVENT
SUMMARY:${event.summary}
DTSTART;VALUE=DATE:${event.start}
DTEND;VALUE=DATE:${event.end}
END:VEVENT
`;
    });

    icsContent += `END:VCALENDAR`;

    return new Response(icsContent, {
      headers: { "Content-Type": "text/calendar" }
    });
  }

  // JSON endpoint for debugging
  if (url.pathname === "/trash-schedule.json") {
    const events = createCalendar();
    return new Response(JSON.stringify(events, null, 2), {
      headers: { "Content-Type": "application/json" }
    });
  }

  // Default to ICS
  const events = createCalendar();
  
  let icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Trash Collection Schedule//EN
`;

  events.forEach((event) => {
    icsContent += `BEGIN:VEVENT
SUMMARY:${event.summary}
DTSTART;VALUE=DATE:${event.start}
DTEND;VALUE=DATE:${event.end}
END:VEVENT
`;
  });

  icsContent += `END:VCALENDAR`;

  return new Response(icsContent, {
    headers: { "Content-Type": "text/calendar" }
  });
}