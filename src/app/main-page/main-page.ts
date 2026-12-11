import { Component, signal, OnInit, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../auth-service';
import { Modal } from "../modal/modal";
import { filter } from 'rxjs';
import { NgClass } from '@angular/common';


@Component({
  selector: 'app-main-page',
  imports: [Modal, NgClass],
  templateUrl: './main-page.html',
  styleUrl: './main-page.css',
})
export class MainPage implements OnInit {
  constructor(private http: HttpClient, private authService: AuthService) {}
  Token = sessionStorage.getItem('access_token');

  //Signals
  statusUpdating = signal<string>('');
  showSuccessPopup = signal<boolean>(false);
  searchTerm = signal<string>('');
  idCheck = signal<number>(0);
  deletedId = signal<number>(0);
  fullAnimeList = signal<any[]>([]);
  animeInfo = signal<any | null>(null);
  currentFilter = signal<'all' | 'completed' | 'watching' | 'on_hold' | 'dropped' | 'plan_to_watch'>('all');
  animeCache = signal<Record<number, any>>({});
  isModalVisible = false;
  animeList = computed(() => {
    let list = this.fullAnimeList();
    const filter = this.currentFilter();
    const search = this.searchTerm();
    if (filter !== 'all'){
      list = list.filter(anime => anime.list_status.status === filter);
    }
    if (search !== ''){
      list = list.filter(anime => anime.node.title.toLowerCase().includes(search));
    }
    return list;
  })

  ngOnInit() {
    const sessionId = this.authService.getSessionId();
    
    if (!sessionId) {
    console.error("No session ID found!");
    return;
    }
    this.http.get<any>("http://localhost:3000/myanimelist/list", {
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({ 
      next: (AnimeData) => {
        this.fullAnimeList.set(AnimeData.data);
      },  
      error: (error) => console.error(error)
  });
  }
  showModal() {
	this.isModalVisible = true;
  }
  hideModal() {
	this.isModalVisible = false;
  }

  removeFromList(id: number){
    const sessionId = this.authService.getSessionId();
    if (!sessionId) {
    console.error("No session ID found!");
    return;
    }
    if (id === this.deletedId()) {
    return;
    }
    this.deletedId.set(id);
    this.http.delete<any>(`http://localhost:3000/myanimelist/remove/${id}`,{
      params: { id: id.toString() },
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({
      next: () =>{
        this.showSuccessPopup.set(true);
        //Refreshes the anime list to show the updated status
        this.http.get<any>("http://localhost:3000/myanimelist/list", {
      headers: {
        'x-session-id': sessionId
      }
      }).subscribe({ 
        next: (AnimeData) => {
          this.fullAnimeList.set(AnimeData.data);
      },
      error: (error) => console.error(error)
  });
      },
      error: (error) => console.error(error)
  })
  }
  
  onSearch(event: Event){
    const input = event.target as HTMLInputElement;
    const filter = input.value.toLowerCase();
    this.searchTerm.set(filter);
  }

  logOut(){
    sessionStorage.removeItem('session_id');
    sessionStorage.removeItem('access_token');
    window.location.href = '/home';
  }
  //Maybe look into computed function that returns a signal instead
  setFilter(filter: 'all' | 'completed' | 'watching' | 'on_hold' | 'dropped' | 'plan_to_watch') {
    this.currentFilter.set(filter);
    }
  getInfo(id: number){
    const cached = this.animeCache()[id];
    if (cached) {
      this.animeInfo.set(cached);
      this.showModal();
      return;
    }
    
    const sessionId = this.authService.getSessionId();
    if (!sessionId) {
    console.error("No session ID found!");
    return;
    }
    this.animeInfo.set(null);
    //Sends the id needed for the get request and sends back the data for the anime with that id
    this.http.post<any>("http://localhost:3000/myanimelist/info",{id},{
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({
      next: (data) =>{
        this.animeCache.update(cache => ({
          ...cache,
          [id]: data
        }));
        this.animeInfo.set(data);
        if(!this.animeInfo().studios[0]){
          this.animeInfo().studios[0] = {name: 'N/A'};
        }
      },
      error: (error) => console.error(error)
    })
    this.showModal();
  }
  updateWatchingStatus(id: number, status: string, score: number){
    let numWatchedEpisodes: number | undefined;
    const sessionId = this.authService.getSessionId();
    if (!sessionId) {
    console.error("No session ID found!");
    return;
    }
      if (status === 'completed' ){
        numWatchedEpisodes = this.animeInfo().num_episodes;  
      }
    if(!id){
      console.error("No id provided!", id);
      return;
    }
    status = this.statusUpdating();
     this.http.post<any>("http://localhost:3000/myanimelist/update-status",{id,filter:status,score:score,num_watched_episodes:numWatchedEpisodes},{
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({
      next: () =>{
      //Refreshes the anime list to show the updated status
       this.http.get<any>("http://localhost:3000/myanimelist/list", {
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({ 
      next: (AnimeData) => {
        this.fullAnimeList.set(AnimeData.data);
        //this.setFilter(this.currentFilter());
      },
      error: (error) => console.error(error)
  });
      },
      error: (error) => console.error(error)
    })
  }
  addToWatchLater(id: number){
    const sessionId = this.authService.getSessionId();
    if (!sessionId) {
    console.error("No session ID found!");
    return;
    }
    if(!id){
      console.error("No id provided!", id);
      return;
    }
    this.http.post<any>("http://localhost:3000/myanimelist/update-status",{id,filter:"plan_to_watch",score:0,num_watched_episodes:0},{
      headers: {
        'x-session-id': sessionId
      }
    }).subscribe({
      next: () => {
      this.showSuccessPopup.set(true);
      //Refreshes the anime list to show the updated status
       this.http.get<any>("http://localhost:3000/myanimelist/list", {
      headers: {
        'x-session-id': sessionId
      }
      }).subscribe({ 
        next: (AnimeData) => {
        this.fullAnimeList.set(AnimeData.data);
      },
      error: (error) => console.error(error)
      });
      },
      error: (error) => console.error(error)
    });
  }
}
