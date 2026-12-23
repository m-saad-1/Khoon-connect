// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {NewRequest} from '../src/features/requests';
import {useApp} from '../src/store/useApp';
afterEach(cleanup);
it('parses a sample without creating a request before human confirmation',async()=>{
 const before=useApp.getState().data.requests.length;
 render(<MemoryRouter><NewRequest/></MemoryRouter>);
 const user=userEvent.setup();
 await user.click(screen.getByRole('button',{name:/B- chahiye/}));
 await user.click(screen.getByRole('button',{name:'Parse message'}));
 expect((screen.getByLabelText(/Blood group/) as HTMLSelectElement).value).toBe('B-');
 expect((screen.getByLabelText(/Hospital/) as HTMLSelectElement).value).toBe('lrh');
 expect(useApp.getState().data.requests).toHaveLength(before);
 await user.click(screen.getByRole('button',{name:'Create confirmed request'}));
 expect(screen.getByRole('alert').textContent).toMatch(/Please confirm/);
 expect(useApp.getState().data.requests).toHaveLength(before);
});
