import React, { useState, useEffect } from 'react';
import { FaCalculator, FaBackspace } from 'react-icons/fa';
import Window from './Window';
import './Calculator.css';

const Calculator = ({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown, onMaximizeChange }) => {
    const [display, setDisplay] = useState('0');
    const [equation, setEquation] = useState('');
    const [isNewNumber, setIsNewNumber] = useState(true);
    const [isWindowMaximized, setIsWindowMaximized] = useState(false);

    const handleNumber = (num) => {
        if (display === '0' || isNewNumber) {
            setDisplay(num);
            setIsNewNumber(false);
        } else {
            setDisplay(display + num);
        }
    };

    const handleOperator = (op) => {
        setEquation(display + ' ' + op + ' ');
        setIsNewNumber(true);
    };

    const calculate = () => {
        try {
            // Safe evaluation using simple parsing or Function (caution with eval)
            // For a simple calculator, we can parse the equation string
            const fullEquation = equation + display;
            // eslint-disable-next-line
            const result = new Function('return ' + fullEquation.replace(/×/g, '*').replace(/÷/g, '/'))();

            // Format result to avoid long decimals
            const formattedResult = String(Math.round(result * 100000000) / 100000000);

            setDisplay(formattedResult);
            setEquation('');
            setIsNewNumber(true);
        } catch (e) {
            setDisplay('Error');
            setEquation('');
            setIsNewNumber(true);
        }
    };

    const clear = () => {
        setDisplay('0');
        setEquation('');
        setIsNewNumber(true);
    };

    const handleBackspace = () => {
        if (display.length > 1) {
            setDisplay(display.slice(0, -1));
        } else {
            setDisplay('0');
            setIsNewNumber(true);
        }
    };

    const handleKeyDown = (e) => {
        if (!isOpen || isMinimized) return;

        if (e.key >= '0' && e.key <= '9') handleNumber(e.key);
        if (e.key === '.') handleNumber('.');
        if (e.key === '+') handleOperator('+');
        if (e.key === '-') handleOperator('-');
        if (e.key === '*') handleOperator('*');
        if (e.key === '/') handleOperator('/');
        if (e.key === 'Enter' || e.key === '=') {
            e.preventDefault();
            calculate();
        }
        if (e.key === 'Escape') clear();
        if (e.key === 'Backspace') handleBackspace();
    };

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    const btnClass = "calc-btn";
    const opClass = "calc-btn operator";

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            title="Calculator"
            icon={<FaCalculator color="#0078d4" />}
            defaultWidth={350}
            defaultHeight={500}
            minWidth={300}
            minHeight={400}
            resizable={true}
            onStartClick={onStartClick}
            onMaximizeChange={(val) => {
                setIsWindowMaximized(val);
                if (onMaximizeChange) onMaximizeChange(val);
            }}
            className="calculator-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className={`calculator-container ${isWindowMaximized ? 'maximized' : ''}`}>
                <div className="calc-display-area">
                    <div className="calc-equation">{equation}</div>
                    <div className="calc-current">{display}</div>
                </div>
                <div className="calc-keypad">
                    <button className={btnClass} onClick={() => clear()}>C</button>
                    <button className={btnClass} onClick={() => clear()}>CE</button>
                    <button className={btnClass} onClick={handleBackspace}><FaBackspace /></button>
                    <button className={opClass} onClick={() => handleOperator('/')}>÷</button>

                    <button className={btnClass} onClick={() => handleNumber('7')}>7</button>
                    <button className={btnClass} onClick={() => handleNumber('8')}>8</button>
                    <button className={btnClass} onClick={() => handleNumber('9')}>9</button>
                    <button className={opClass} onClick={() => handleOperator('*')}>×</button>

                    <button className={btnClass} onClick={() => handleNumber('4')}>4</button>
                    <button className={btnClass} onClick={() => handleNumber('5')}>5</button>
                    <button className={btnClass} onClick={() => handleNumber('6')}>6</button>
                    <button className={opClass} onClick={() => handleOperator('-')}>-</button>

                    <button className={btnClass} onClick={() => handleNumber('1')}>1</button>
                    <button className={btnClass} onClick={() => handleNumber('2')}>2</button>
                    <button className={btnClass} onClick={() => handleNumber('3')}>3</button>
                    <button className={opClass} onClick={() => handleOperator('+')}>+</button>

                    <button className={btnClass} onClick={() => { /* Negate */ }}>+/-</button>
                    <button className={btnClass} onClick={() => handleNumber('0')}>0</button>
                    <button className={btnClass} onClick={() => handleNumber('.')}>.</button>
                    <button className={`${opClass} equals`} onClick={calculate}>=</button>
                </div>
            </div>
        </Window>
    );
};

export default Calculator;
