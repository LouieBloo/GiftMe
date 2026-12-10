import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth-service/auth.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UserService {

  private auth = inject(AuthService);

  public get(userId: string): Observable<any> {
    return this.auth.request('get', '/users/' + userId);
  }

  public resetPassword(email:string): Observable<any> {
    return this.auth.request('post', '/users/reset-password', {
      email: email
    });
  }

  public changePassword(token: string, password: string): Observable<any> {
    return this.auth.request('post', '/users/change-password', {
      token: token,
      password: password
    });
  }

 
}
