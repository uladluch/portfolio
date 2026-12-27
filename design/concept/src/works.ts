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
  role: 'Product' | 'Growth' // names the page while this work is in the phone
}

export const WORKS: Work[] = [
  { title: 'Serene', cover: serenePortrait, color: '#8fb4d8', role: 'Product' },
  { title: 'Calorie Counter', cover: calorieIcon, color: '#8bc53f', role: 'Product' },
  { title: 'Serene', cover: sereneLogo, color: '#c9a8f5', role: 'Growth' },
  { title: 'Calorie Counter', cover: calorieChart, color: '#ff6a3d', role: 'Product' },
  { title: 'Serene', cover: sereneSky, color: '#b48fd0', role: 'Growth' },
  { title: 'Serene', cover: sereneJacket, color: '#c9c02a', role: 'Growth' },
  { title: 'Stream Vision 2', cover: streamVision, color: '#1768f5', role: 'Product' },
]
