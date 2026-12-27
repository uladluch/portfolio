import calorieChart from './assets/covers/calorie-chart.webp'
import calorieIcon from './assets/covers/calorie-icon.webp'
import sereneJacket from './assets/covers/serene-jacket.webp'
import sereneLogo from './assets/covers/serene-logo.webp'
import serenePortrait from './assets/covers/serene-portrait.webp'
import sereneSky from './assets/covers/serene-sky.webp'
import streamVision from './assets/covers/stream-vision.webp'

export type Work = {
  title: string
  cover: string
  color: string // stands in until the cover loads
}

export const WORKS: Work[] = [
  { title: 'Serene', cover: serenePortrait, color: '#8fb4d8' },
  { title: 'Calorie Counter', cover: calorieIcon, color: '#8bc53f' },
  { title: 'Serene', cover: sereneLogo, color: '#c9a8f5' },
  { title: 'Calorie Counter', cover: calorieChart, color: '#ff6a3d' },
  { title: 'Serene', cover: sereneSky, color: '#b48fd0' },
  { title: 'Serene', cover: sereneJacket, color: '#c9c02a' },
  { title: 'Stream Vision 2', cover: streamVision, color: '#1768f5' },
]
