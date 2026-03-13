import React, { useState } from 'react';
import Window from './Window';
import { FaCalendarAlt, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import './Calendar.css';

const Calendar = ({ isOpen, onClose, isMinimized, onMinimize, onMaximizeChange, style, onMouseDown }) => {
    const [currentDate, setCurrentDate] = useState(new Date());

    const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const prevMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    };

    const nextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    };

    const monthNames = [
        "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
        "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    const daysOfWeek = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const today = new Date();

    const days = [];
    const totalDays = daysInMonth(year, month);
    const firstDay = firstDayOfMonth(year, month);

    // Empty slots for previous month's days
    for (let i = 0; i < firstDay; i++) {
        days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    // Actual days of the month
    for (let d = 1; d <= totalDays; d++) {
        const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
        days.push(
            <div key={d} className={`calendar-day ${isToday ? 'today' : ''}`}>
                {d}
            </div>
        );
    }

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onMaximizeChange={onMaximizeChange}
            title="Calendario"
            icon={<FaCalendarAlt color="#0078d4" />}
            defaultWidth={400}
            defaultHeight={450}
            className="calendar-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="calendar-container">
                <div className="calendar-header">
                    <button onClick={prevMonth} className="nav-btn"><FaChevronLeft /></button>
                    <div className="current-month">
                        {monthNames[month]} {year}
                    </div>
                    <button onClick={nextMonth} className="nav-btn"><FaChevronRight /></button>
                </div>
                <div className="calendar-weekdays">
                    {daysOfWeek.map(day => (
                        <div key={day} className="weekday">{day}</div>
                    ))}
                </div>
                <div className="calendar-grid">
                    {days}
                </div>
                <div className="calendar-footer">
                    Hoy: {today.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>
        </Window>
    );
};

export default Calendar;
