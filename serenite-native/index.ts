import { registerRootComponent } from 'expo';
// Doit être chargé avant tout : définit la tâche GPS d'arrière-plan.
import './src/tracking';
import App from './App';

registerRootComponent(App);
