@echo off
start cmd /k "cd backend && node server.js"
start cmd /k "cd frontend && npm start"
start cmd /k "cd simulator && python simulate.py --server http://localhost:4000"
