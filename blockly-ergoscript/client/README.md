# ErgoScript Visual Builder - React Client

A modern React-based visual programming interface for building ErgoScript smart contracts using Blockly.

## 🚀 Features

- **Visual Block Editor**: Drag-and-drop interface powered by Google Blockly
- **Real-time Code Generation**: See ErgoScript code as you build
- **TypeScript**: Full type safety throughout the codebase
- **Modern Stack**: React 18 + Vite + Tailwind CSS + Zustand
- **Export/Import**: Save and load your block configurations
- **Responsive Design**: Works on desktop and tablet

## 📦 Project Structure

```
client/
├── src/
│   ├── blocks/              # Block definitions
│   │   ├── definitions.ts   # ErgoScript block configs
│   │   ├── types.ts         # TypeScript types
│   │   └── index.ts
│   ├── generators/          # Code generators
│   │   ├── ErgoScriptGenerator.ts  # Main serializer
│   │   └── index.ts
│   ├── components/          # React components
│   │   ├── BlocklyEditor/   # Blockly workspace
│   │   ├── CodePreview/     # Generated code display
│   │   ├── Toolbar/         # Action buttons
│   │   └── Layout/          # App layout
│   ├── hooks/               # Custom React hooks
│   │   └── useBlockly.ts    # Blockly integration hook
│   ├── store/               # State management (Zustand)
│   │   └── workspaceStore.ts
│   ├── App.tsx              # Main application
│   ├── main.tsx             # Entry point
│   └── index.css            # Global styles
├── public/
│   └── ico.png              # Favicon
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.js
└── postcss.config.js
```

## 🛠️ Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
cd client
npm install
```

### Development

```bash
npm run dev
```

This will start the development server at `http://localhost:3000`

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## 🧱 Available Blocks

| Block             | Description                         |
| ----------------- | ----------------------------------- |
| `public_key`      | Single signature requirement        |
| `and`             | Logical AND (&&)                    |
| `or`              | Logical OR (\|\|)                   |
| `timelock`        | Block height conditional            |
| `threshold`       | Multi-signature (atLeast)           |
| `self_box`        | SELF box reference                  |
| `box_value`       | Get box value                       |
| `comparison`      | Compare values (==, !=, >, <, etc.) |
| `number_constant` | Long number literal                 |
| `height`          | Current blockchain HEIGHT           |

## 🔧 Adding New Blocks

1. Add block definition in `src/blocks/definitions.ts`
2. Add code generator in `src/generators/ErgoScriptGenerator.ts`
3. Update toolbox categories if needed

## 📄 License

Apache-2.0
