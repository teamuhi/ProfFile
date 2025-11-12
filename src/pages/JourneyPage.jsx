import '../App.css';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import JourneyList from '../components/JourneyList';

function JourneyPage() {
  return (
    <div className="main-page-vertical-container">
      <TopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className="main-content">
          <JourneyList />
        </div>
      </div>
    </div>
  );
}

export default JourneyPage;
