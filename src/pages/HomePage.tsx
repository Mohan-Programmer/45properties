import React from 'react';
import {
  CategoriesSection,
  HeroSection,
  MapSection,
  RentalsDeskSection,
  SearchBarCard,
  SpotlightSection,
  StatsStrip,
} from '../components/HomeTopSections';
import {
  BookVisitSection,
  EmiCalculatorSection,
  FarmCompareSection,
  ForOwnersSection,
  HandpickedSection,
  NeighbourhoodsSection,
  PlotRateBoardSection,
  ProcessSection,
  StorySection,
  VisitOfficeSection,
  WhyUsSection,
} from '../components/HomeBottomSections';

export function HomePage() {
  return (
    <>
      <HeroSection />
      <SearchBarCard />
      <SpotlightSection />
      <RentalsDeskSection />
      <StatsStrip />
      <CategoriesSection />
      <MapSection />
      <HandpickedSection />
      <FarmCompareSection />
      <NeighbourhoodsSection />
      <PlotRateBoardSection />
      <StorySection />
      <WhyUsSection />
      <ProcessSection />
      <EmiCalculatorSection />
      <BookVisitSection />
      <ForOwnersSection />
      <VisitOfficeSection />
    </>
  );
}
