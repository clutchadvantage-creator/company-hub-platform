import { useCallback, useEffect, useMemo, useState } from "react";

import AdminEditorPanel from "../../components/AdminEditorPanel";
import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  createHolidayEntry,
  deleteHolidayEntry,
  fetchHolidayCalendar,
  updateHolidayEntry,
} from "../../services/resourcesApi";

const holidayFields = [
  {
    name: "holidayName",
    label: "Holiday Name",
    placeholder: "Enter holiday or shutdown name",
  },
  {
    name: "date",
    label: "Date",
    type: "date",
  },
  {
    name: "notes",
    label: "Notes",
    type: "textarea",
    placeholder: "Add notes or shutdown details",
    fullWidth: true,
  },
];

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(value) {
  if (!value) {
    return "Not scheduled";
  }

  const parsedDate = new Date(`${value}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parsedDate);
}

function buildCalendarCells(displayedMonth, holidayMap) {
  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const leadingEmptyCells = firstDayOfMonth.getDay();
  const totalDays = lastDayOfMonth.getDate();
  const cells = [];

  for (let index = 0; index < leadingEmptyCells; index += 1) {
    cells.push(null);
  }

  for (let dayNumber = 1; dayNumber <= totalDays; dayNumber += 1) {
    const isoDate = new Date(year, month, dayNumber).toISOString().slice(0, 10);
    cells.push({
      dayNumber,
      isoDate,
      items: holidayMap.get(isoDate) || [],
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

export default function HolidayCalendar() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [displayedMonth, setDisplayedMonth] = useState(() => new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchHolidayCalendar();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load the holiday calendar.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchHolidayCalendar()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(error.message || "Unable to load the holiday calendar.");
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const holidayMap = useMemo(() => {
    return items.reduce((map, item) => {
      if (!item.date) {
        return map;
      }

      const currentItems = map.get(item.date) || [];
      currentItems.push(item);
      map.set(item.date, currentItems);
      return map;
    }, new Map());
  }, [items]);

  const calendarCells = useMemo(() => {
    return buildCalendarCells(displayedMonth, holidayMap);
  }, [displayedMonth, holidayMap]);

  const upcomingHolidays = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);

    return items
      .filter((item) => item.date && item.date >= today)
      .sort((leftItem, rightItem) => leftItem.date.localeCompare(rightItem.date));
  }, [items]);

  async function handleCreate(payload) {
    const response = await createHolidayEntry(payload);
    await loadItems();
    return response;
  }

  async function handleUpdate(itemId, payload) {
    const response = await updateHolidayEntry(itemId, payload);
    await loadItems();
    return response;
  }

  async function handleDelete(itemId) {
    const response = await deleteHolidayEntry(itemId);
    await loadItems();
    return response;
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="Holiday Calendar"
        title="Track holidays and shutdown periods"
        description="Display company holiday dates and shutdown notes in a clear calendar view with an upcoming schedule section for quick reference."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Upcoming Holidays"
        title="What is coming up next"
        description="Saved holiday entries that are today or later appear here in order."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading holiday schedule...</div>
        ) : errorMessage ? (
          <div style={errorBannerStyle}>{errorMessage}</div>
        ) : upcomingHolidays.length ? (
          <div style={upcomingGridStyle}>
            {upcomingHolidays.map((item) => (
              <article key={item.id} style={upcomingCardStyle}>
                <div style={upcomingDateStyle}>{formatDate(item.date)}</div>
                <h4 style={upcomingTitleStyle}>{item.holidayName || "Holiday"}</h4>
                <p style={upcomingNotesStyle}>
                  {item.notes || "No notes added for this holiday yet."}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No holiday or shutdown entries have been scheduled yet.
          </div>
        )}
      </ToolSectionCard>

      <ToolSectionCard
        eyebrow="Calendar View"
        title={new Intl.DateTimeFormat("en-US", {
          month: "long",
          year: "numeric",
        }).format(displayedMonth)}
        description="Review the selected month and see which days already have holiday or shutdown entries."
      >
        <div style={calendarHeaderStyle}>
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() =>
              setDisplayedMonth(
                (currentDate) =>
                  new Date(
                    currentDate.getFullYear(),
                    currentDate.getMonth() - 1,
                    1,
                  ),
              )
            }
          >
            Previous Month
          </button>

          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() =>
              setDisplayedMonth(
                new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              )
            }
          >
            Current Month
          </button>

          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() =>
              setDisplayedMonth(
                (currentDate) =>
                  new Date(
                    currentDate.getFullYear(),
                    currentDate.getMonth() + 1,
                    1,
                  ),
              )
            }
          >
            Next Month
          </button>
        </div>

        <div style={calendarGridStyle}>
          {weekdayLabels.map((label) => (
            <div key={label} style={weekdayCellStyle}>
              {label}
            </div>
          ))}

          {calendarCells.map((cell, index) =>
            cell ? (
              <div key={cell.isoDate} style={calendarDayStyle}>
                <div style={calendarDayNumberStyle}>{cell.dayNumber}</div>
                {cell.items.length ? (
                  <div style={holidayStackStyle}>
                    {cell.items.map((item) => (
                      <div key={item.id} style={holidayChipStyle}>
                        {item.holidayName || "Holiday"}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={calendarEmptyCopyStyle}>No entries</div>
                )}
              </div>
            ) : (
              <div key={`empty-${index}`} style={calendarEmptyCellStyle} />
            ),
          )}
        </div>
      </ToolSectionCard>

      {isAdmin ? (
        <AdminEditorPanel
          title="Manage Holiday Calendar Entries"
          description="Add holidays and shutdown periods so the calendar view and upcoming list stay accurate."
          fields={holidayFields}
          items={items}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          getItemTitle={(item) => item.holidayName || "Holiday"}
          getItemMeta={(item) => formatDate(item.date)}
          getItemSummary={(item) =>
            item.notes || "No notes have been saved for this holiday entry."
          }
          emptyMessage="No holidays have been saved yet."
          createLabel="Add Holiday"
          updateLabel="Save Holiday"
        />
      ) : null}
    </>
  );
}

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
};

const errorBannerStyle = {
  background: "rgba(127,29,29,0.22)",
  border: "1px solid rgba(239,68,68,0.24)",
  color: "#fecaca",
  borderRadius: "16px",
  padding: "14px 16px",
  fontWeight: 700,
};

const upcomingGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "16px",
};

const upcomingCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
};

const upcomingDateStyle = {
  color: "#fde68a",
  fontSize: "13px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const upcomingTitleStyle = {
  margin: "12px 0 8px",
  color: "#fff",
  fontSize: "22px",
};

const upcomingNotesStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
  fontSize: "15px",
};

const calendarHeaderStyle = {
  display: "flex",
  gap: "12px",
  justifyContent: "space-between",
  flexWrap: "wrap",
  marginBottom: "18px",
};

const secondaryButtonStyle = {
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const calendarGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: "10px",
};

const weekdayCellStyle = {
  textAlign: "center",
  color: "#fde68a",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  paddingBottom: "4px",
};

const calendarDayStyle = {
  minHeight: "118px",
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "12px",
  display: "grid",
  alignContent: "start",
  gap: "10px",
};

const calendarEmptyCellStyle = {
  minHeight: "118px",
  background: "rgba(12,12,12,0.52)",
  border: "1px dashed #242424",
  borderRadius: "16px",
};

const calendarDayNumberStyle = {
  color: "#fff",
  fontSize: "16px",
  fontWeight: 800,
};

const holidayStackStyle = {
  display: "grid",
  gap: "8px",
};

const holidayChipStyle = {
  background: "rgba(220,38,38,0.14)",
  border: "1px solid rgba(220,38,38,0.22)",
  color: "#fecaca",
  borderRadius: "12px",
  padding: "8px 10px",
  fontSize: "12px",
  fontWeight: 700,
  lineHeight: 1.4,
};

const calendarEmptyCopyStyle = {
  color: "#777",
  fontSize: "12px",
};
