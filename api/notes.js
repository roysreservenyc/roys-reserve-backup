import { put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { receive } from '../lib/notes.js'

export default function handler(req,res) {
  return receive(req,res, note => put(
    'notes/'+note.date.slice(0,10)+'/'+randomUUID()+'.json',
    JSON.stringify(note),
    {access:'private',contentType:'application/json',allowOverwrite:false}
  ))
}
