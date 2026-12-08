// Point d'entrée : enregistre le widget Android, puis lance l'app (Expo Router).
import { registerWidgets } from './src/widget/register';
import 'expo-router/entry';

registerWidgets();
