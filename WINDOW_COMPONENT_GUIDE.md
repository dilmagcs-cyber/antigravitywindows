# Cómo Crear Nuevos Módulos con el Componente Window

El componente `Window` es un wrapper reutilizable que proporciona todas las funcionalidades de ventana de Windows 11:
- ✅ Arrastrar ventana
- ✅ Redimensionar (8 handles: N, S, E, W, NE, NW, SE, SW)
- ✅ Maximizar/Restaurar
- ✅ Minimizar
- ✅ Cerrar
- ✅ Estilos modernos de Windows 11

## Ejemplo Básico

```javascript
import React from 'react';
import Window from './Window';
import { FaIcon } from 'react-icons/fa';

const MyNewApp = ({ isOpen, onClose, isMinimized, onMinimize }) => {
  return (
    <Window
      isOpen={isOpen}
      onClose={onClose}
      isMinimized={isMinimized}
      onMinimize={onMinimize}
      title="Mi Aplicación"
      icon={<FaIcon color="#4CAF50" />}
      defaultWidth={800}
      defaultHeight={600}
      minWidth={400}
      minHeight={300}
      resizable={true}
      className="my-app-window"
    >
      {/* Tu contenido aquí */}
      <div className="my-app-content">
        <h1>¡Hola Mundo!</h1>
        <p>Este es mi nuevo módulo.</p>
      </div>
    </Window>
  );
};

export default MyNewApp;
```

## Props del Componente Window

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `isOpen` | boolean | - | **Requerido**. Controla si la ventana está abierta |
| `onClose` | function | - | **Requerido**. Callback cuando se cierra la ventana |
| `isMinimized` | boolean | - | **Requerido**. Controla si la ventana está minimizada |
| `onMinimize` | function | - | **Requerido**. Callback cuando se minimiza |
| `title` | string | - | Título que aparece en la barra de la ventana |
| `icon` | ReactNode | null | Ícono que aparece junto al título |
| `children` | ReactNode | - | Contenido de la ventana |
| `defaultWidth` | number | 800 | Ancho inicial en píxeles |
| `defaultHeight` | number | 600 | Alto inicial en píxeles |
| `minWidth` | number | 400 | Ancho mínimo permitido |
| `minHeight` | number | 300 | Alto mínimo permitido |
| `resizable` | boolean | true | Si la ventana puede redimensionarse |
| `className` | string | '' | Clase CSS adicional para personalización |

## Integración en App.jsx

### 1. Importar el componente
```javascript
import MyNewApp from './components/MyNewApp';
```

### 2. Agregar estados
```javascript
const [isMyAppOpen, setIsMyAppOpen] = useState(false);
const [isMyAppMinimized, setIsMyAppMinimized] = useState(false);
```

### 3. Crear handlers
```javascript
const openMyApp = () => {
  setIsMyAppOpen(true);
  setIsMyAppMinimized(false);
};

const toggleMyAppMinimize = () => {
  setIsMyAppMinimized(!isMyAppMinimized);
};
```

### 4. Renderizar el componente
```javascript
<MyNewApp
  isOpen={isMyAppOpen}
  onClose={() => setIsMyAppOpen(false)}
  isMinimized={isMyAppMinimized}
  onMinimize={toggleMyAppMinimize}
/>
```

## Ejemplo Completo: Calculadora

```javascript
import React, { useState } from 'react';
import Window from './Window';
import { FaCalculator } from 'react-icons/fa';
import './Calculator.css';

const Calculator = ({ isOpen, onClose, isMinimized, onMinimize }) => {
  const [display, setDisplay] = useState('0');

  const handleNumber = (num) => {
    setDisplay(display === '0' ? num : display + num);
  };

  const handleClear = () => {
    setDisplay('0');
  };

  return (
    <Window
      isOpen={isOpen}
      onClose={onClose}
      isMinimized={isMinimized}
      onMinimize={onMinimize}
      title="Calculator"
      icon={<FaCalculator color="#2196F3" />}
      defaultWidth={400}
      defaultHeight={500}
      minWidth={300}
      minHeight={400}
      resizable={false}
      className="calculator-window"
    >
      <div className="calculator-body">
        <div className="calculator-display">{display}</div>
        <div className="calculator-buttons">
          <button onClick={handleClear}>C</button>
          <button onClick={() => handleNumber('7')}>7</button>
          <button onClick={() => handleNumber('8')}>8</button>
          <button onClick={() => handleNumber('9')}>9</button>
          {/* Más botones... */}
        </div>
      </div>
    </Window>
  );
};

export default Calculator;
```

## Estilos Personalizados

Puedes personalizar los estilos de tu aplicación usando la clase CSS que pasas:

```css
/* Calculator.css */
.calculator-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
}

.calculator-display {
  background: #000;
  color: #0f0;
  padding: 20px;
  font-size: 32px;
  text-align: right;
  border-radius: 8px;
  font-family: 'Courier New', monospace;
}

.calculator-buttons {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  flex: 1;
}

.calculator-buttons button {
  background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
  border: none;
  border-radius: 8px;
  color: #fff;
  font-size: 24px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s ease;
}

.calculator-buttons button:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(33, 150, 243, 0.4);
}
```

## Tips y Mejores Prácticas

1. **Siempre pasa los 4 props requeridos**: `isOpen`, `onClose`, `isMinimized`, `onMinimize`
2. **Usa íconos de react-icons** para mantener consistencia visual
3. **Define minWidth y minHeight** apropiados para tu contenido
4. **Usa className** para estilos específicos de tu app
5. **El contenido debe ser responsive** dentro de la ventana
6. **Usa flex o grid** para layouts dentro del contenido
7. **Considera el estado minimizado** - la ventana se oculta automáticamente

## Agregar Ícono en el Desktop

Para que tu nueva app aparezca en el desktop:

```javascript
// Desktop.jsx
const icons = [
  // ... otros íconos
  { 
    id: 9, 
    name: 'Calculator', 
    icon: <FaCalculator color="#2196F3" />, 
    color: '#2196F3', 
    action: 'calculator' 
  },
];

// En handleDoubleClick:
else if (icon.action === 'calculator' && onCalculatorOpen) {
  onCalculatorOpen();
}
```

## Ventajas del Componente Window

✅ **Reutilizable**: Escribe una vez, usa en todos tus módulos
✅ **Consistente**: Todas las ventanas se comportan igual
✅ **Mantenible**: Cambios en Window afectan a todas las apps
✅ **Profesional**: Look & feel de Windows 11 auténtico
✅ **Flexible**: Personalizable con props y CSS
✅ **Completo**: Todas las funcionalidades esperadas

¡Ahora puedes crear nuevos módulos en minutos en lugar de horas! 🚀
