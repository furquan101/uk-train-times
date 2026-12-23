import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { BoardPage } from './BoardPage.tsx';
import { HomePage } from './HomePage.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/station/:code" element={<BoardPage type="departures" />} />
        <Route path="/station/:code/arrivals" element={<BoardPage type="arrivals" />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
    <footer>
      Powered by <a href="https://www.nationalrail.co.uk">National Rail Enquiries</a>
    </footer>
  </StrictMode>,
);
